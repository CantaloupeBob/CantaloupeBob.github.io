import { createBrowserRouter, Navigate } from "react-router";
import CityPage from "../pages/CityPage";

// Every route renders the same city; the URL only decides where the camera
// goes (see src/city/navigation.ts). Unknown paths are redirected by CityPage.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <CityPage />,
    children: [
      { index: true, element: null },
      { path: "about", element: null },
      { path: "work", element: null },
      { path: "work/:slug", element: null },
      { path: "stuff", element: null },
      { path: "stuff/:slug", element: null },
      { path: "open-source", element: null },
      { path: "contact", element: null },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
