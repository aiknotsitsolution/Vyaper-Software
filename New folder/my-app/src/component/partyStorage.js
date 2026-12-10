const PARTY_STORAGE_KEY = "vyapar-parties";

export const initialParties = [
  { id: 1, name: "umar", amount: "0.00", phone: "", transactions: [] },
  { id: 2, name: "Aditya jain", amount: "0.00", phone: "", transactions: [] },
];

export function loadParties() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(PARTY_STORAGE_KEY);
  } catch {
    throw new Error("Parties could not be loaded from this browser.");
  }

  if (serialized === null) return initialParties;

  let storedParties;
  try {
    storedParties = JSON.parse(serialized);
  } catch {
    throw new Error("Saved party data is invalid. Clear the corrupted party data and try again.");
  }
  if (!Array.isArray(storedParties) || storedParties.some((party) => !party || typeof party.name !== "string")) {
    throw new Error("Saved party data is invalid. Clear the corrupted party data and try again.");
  }

  const parties = [...initialParties];
  storedParties.forEach((party) => {
    if (!parties.some((existingParty) => existingParty.id === party.id)) {
      parties.push(party);
    }
  });
  return parties;
}

export function saveParty(party) {
  const parties = loadParties();
  let id = Date.now();
  while (parties.some((existingParty) => existingParty.id === id)) id += 1;
  const newParty = {
    ...party,
    id,
    amount: "0.00",
    transactions: [],
  };
  const updatedParties = [...parties, newParty];

  try {
    window.localStorage.setItem(PARTY_STORAGE_KEY, JSON.stringify(updatedParties));
  } catch {
    throw new Error("The party could not be saved to this browser. Check available storage and try again.");
  }
  return { newParty, parties: updatedParties };
}
