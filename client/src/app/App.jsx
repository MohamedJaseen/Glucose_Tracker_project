import { BrowserRouter, Route, Routes } from "react-router";
import { Providers } from "./Providers.jsx";
import { HomePage } from "../features/health/HomePage.jsx";

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
        </Routes>
      </BrowserRouter>
    </Providers>
  );
}
