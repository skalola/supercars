const [client] = process.argv.slice(2);
const tasks = {
  automaker: "PROPOSE_FACTORY_BUILD",
  supplier: "PROPOSE_PART_APPLICATION",
  retailer: "PROPOSE_STOCKED_OFFER",
  shop: "PROPOSE_APPOINTMENT_SLOT",
};

function propose(data) {
  switch (client) {
    case "automaker": {
      const { variant: trim, factoryAttributes } = data.identity;
      const { engine, transmission, drivetrain } = factoryAttributes;
      return trim && engine && transmission && drivetrain ? { revision: data.revision, trim, engine, transmission, drivetrain } : null;
    }
    case "supplier": {
      const direct = data.applications.filter(row => row.kind === "FITMENT" && row.decision === "DIRECT" &&
        data.sources.some(source => source.id === row.sourceId && source.revision === row.sourceRevision && source.status === "PUBLISHED"));
      if (direct.length !== 1) return null;
      const [{ id, sourceId, sourceRevision }] = direct;
      return { assertionId: id, sourceId, sourceRevision };
    }
    case "retailer": {
      const offers = data.offers.filter(row => row.available >= 1 && row.amountMinor > 0 && row.partId === data.product?.id);
      if (offers.length !== 1) return null;
      const [{ partId, amountMinor, currency, checkedAt, evidenceId }] = offers;
      return { partId, unitPriceMinor: amountMinor, currency, inventoryCheckedAt: checkedAt, stockId: evidenceId };
    }
    case "shop": {
      if (!data.definition || data.confirmation?.status !== "CONFIRMED" || data.definition.status !== "PUBLISHED") return null;
      const slots = data.slots.filter(row => row.available && row.jobId === data.definition.id);
      if (slots.length !== 1) return null;
      const [{ jobId, shop, startsAt }] = slots;
      return { jobId, shop, startsAt };
    }
  }
}

process.once("message", async message => {
  try {
    if (!Object.hasOwn(tasks, client) || message.version !== 1 || message.client !== client ||
        message.task !== tasks[client] || !/^[a-f0-9]{24}$/.test(message.requestId)) throw new Error("Invalid task");
    const feed = new URL(message.feed);
    if (!["http:", "https:"].includes(feed.protocol) || feed.hostname !== "127.0.0.1" ||
        feed.pathname !== "/feed" || feed.username || feed.password || feed.hash) throw new Error("Invalid feed");
    const response = await fetch(feed, { headers: { Authorization: message.authorization },
      redirect: "error", signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error("Feed unavailable");
    const { version, client: owner, data } = await response.json();
    if (version !== 1 || owner !== client || !data) throw new Error("Invalid feed receipt");
    process.send({ version: 1, client, task: message.task, requestId: message.requestId, status: "PROPOSED", proposal: propose(data) });
  } catch {
    process.send({ status: "UNAVAILABLE" });
  }
});
