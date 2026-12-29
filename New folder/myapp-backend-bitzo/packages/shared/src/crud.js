import express from "express";
import mongoose from "mongoose";
import { requireAuth, requireWorkspace, requireWrite } from "./auth.js";
import { asyncHandler, badRequest, notFound } from "./errors.js";

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function asString(value, name) {
  if (typeof value !== "string") throw badRequest(`Query parameter "${name}" must be a string.`);
  return value;
}

export function paging(query) {
  if (query.limit === "all") {
    return { page: 1, limit: null, skip: 0, all: true };
  }
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(query.limit, 10) || 50));
  return { page, limit, skip: (page - 1) * limit, all: false };
}

export function parseSort(sort, fallback, Model) {
  const raw = typeof sort === "string" && /^-?[A-Za-z_][A-Za-z0-9_.]*$/.test(sort) ? sort : fallback;
  const field = raw.replace(/^-/, "");
  if (field !== "createdAt" && field !== "updatedAt" && !Model.schema.path(field)) return fallback;
  return raw;
}

export function dateRange(query, field) {
  const range = {};
  if (query.from) {
    const from = new Date(asString(query.from, "from"));
    if (Number.isNaN(from.getTime())) throw badRequest("Invalid `from` date.");
    range.$gte = from;
  }
  if (query.to) {
    const to = new Date(asString(query.to, "to"));
    if (Number.isNaN(to.getTime())) throw badRequest("Invalid `to` date.");
    to.setHours(23, 59, 59, 999);
    range.$lte = to;
  }
  return Object.keys(range).length ? { [field]: range } : {};
}

export function findScoped(Model, req, extra = {}) {
  if (!mongoose.isValidObjectId(req.params.id)) throw notFound();
  return Model.findOne({ _id: req.params.id, workspaceId: req.workspaceId, ...extra });
}

/**
 * Workspace-scoped CRUD router (GET list/one, POST, PUT/PATCH, DELETE).
 * hooks: beforeCreate(req,data) -> data | afterCreate(req,doc) | beforeUpdate(req,doc,data) |
 *        afterUpdate(req,doc) | beforeDelete(req,doc) | decorate(req,docs) -> plain objects
 */
export function crudRouter({
  Model, createSchema, updateSchema, searchFields = [], filterFields = [], dateField, select,
  defaultSort = "-createdAt", fixed = {}, hooks = {},
}) {
  const router = express.Router();
  const updateParser = updateSchema || createSchema.partial();
  router.use(requireAuth, requireWorkspace);

  const decorate = async (req, docs) => (hooks.decorate ? hooks.decorate(req, docs) : docs.map((d) => d.toJSON()));

  router.get("/", asyncHandler(async (req, res) => {
    const { page, limit, skip, all } = paging(req.query);
    const filter = { workspaceId: req.workspaceId, ...fixed };
    for (const field of filterFields) {
      if (req.query[field] !== undefined) filter[field] = asString(req.query[field], field);
    }
    if (dateField) Object.assign(filter, dateRange(req.query, dateField));
    if (req.query.q && searchFields.length) {
      const rx = { $regex: escapeRegex(asString(req.query.q, "q").slice(0, 100)), $options: "i" };
      filter.$or = searchFields.map((f) => ({ [f]: rx }));
    }
    const sort = parseSort(req.query.sort, defaultSort, Model);
    const listQuery = Model.find(filter);
    if (select) listQuery.select(select);
    const pagedQuery = listQuery.sort(sort).skip(skip);
    if (!all) pagedQuery.limit(limit);
    const [docs, total] = await Promise.all([
      pagedQuery,
      Model.countDocuments(filter),
    ]);
    res.json({
      data: await decorate(req, docs),
      pagination: {
        page,
        limit: all ? total : limit,
        total,
        pages: all ? 1 : Math.ceil(total / limit),
      },
    });
  }));

  router.get("/:id", asyncHandler(async (req, res) => {
    const doc = await findScoped(Model, req, fixed);
    if (!doc) throw notFound();
    res.json((await decorate(req, [doc]))[0]);
  }));

  router.post("/", requireWrite, asyncHandler(async (req, res) => {
    let data = createSchema.parse(req.body);
    if (hooks.beforeCreate) data = (await hooks.beforeCreate(req, data)) || data;
    const doc = await Model.create({ ...data, ...fixed, workspaceId: req.workspaceId, createdBy: req.user.id });
    let warning;
    if (hooks.afterCreate) {
      try { await hooks.afterCreate(req, doc); } catch (error) { warning = error.message; }
    }
    const out = (await decorate(req, [doc]))[0];
    res.status(201).json(warning ? { ...out, warning } : out);
  }));

  const update = asyncHandler(async (req, res) => {
    const doc = await findScoped(Model, req, fixed);
    if (!doc) throw notFound();
    const data = updateParser.parse(req.body);
    if (hooks.beforeUpdate) await hooks.beforeUpdate(req, doc, data);
    doc.set(data);
    await doc.save();
    let warning;
    if (hooks.afterUpdate) {
      try { await hooks.afterUpdate(req, doc); } catch (error) { warning = error.message; }
    }
    const out = (await decorate(req, [doc]))[0];
    res.json(warning ? { ...out, warning } : out);
  });
  router.put("/:id", requireWrite, update);
  router.patch("/:id", requireWrite, update);

  router.delete("/:id", requireWrite, asyncHandler(async (req, res) => {
    const doc = await findScoped(Model, req, fixed);
    if (!doc) throw notFound();
    if (hooks.beforeDelete) await hooks.beforeDelete(req, doc);
    await doc.deleteOne();
    res.status(204).end();
  }));

  return router;
}
