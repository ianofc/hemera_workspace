import "dotenv/config";
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT || 8000);
const { app, db } = createApp();

app.listen(PORT, "0.0.0.0", () => {
  console.log(
    `[Hemera OS Server] Rodando em http://localhost:${PORT} (DB: ${db.mode})`,
  );
});
