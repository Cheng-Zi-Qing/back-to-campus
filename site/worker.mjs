import { DurableObject } from "cloudflare:workers";
import { answerVisits } from "./visits.mjs";

const TOTAL = "visits";

export class VisitCounter extends DurableObject {
  async read() {
    return (await this.ctx.storage.get(TOTAL)) ?? 0;
  }

  async add() {
    const visits = (await this.read()) + 1;
    await this.ctx.storage.put(TOTAL, visits);
    return visits;
  }
}

export default {
  fetch: (request, env) => answerVisits(request, env.VISITS.getByName("campus")),
};
