import { app } from "./app";
import { env } from "./env";

app.listen(env.PORT, () => {
  console.log(`Server ishga tushdi: http://localhost:${env.PORT}/api/v1/health`);
});
