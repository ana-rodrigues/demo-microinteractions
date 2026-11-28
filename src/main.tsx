import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { TuningProvider } from "./dev/tuning";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <TuningProvider>
      <App />
    </TuningProvider>
  </React.StrictMode>,
);
