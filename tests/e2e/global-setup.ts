import { seedE2eFixtures } from "./fixtures";

export default async function globalSetup() {
  await seedE2eFixtures();
}
