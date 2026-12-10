import { useLocation, useNavigate } from "react-router-dom";
import SettingsPage from "./SettingsPage";

export default function SettingsRoute() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <SettingsPage
      onClose={() => navigate(location.state?.from || "/")}
      initialCategory={location.state?.category || "General"}
    />
  );
}

