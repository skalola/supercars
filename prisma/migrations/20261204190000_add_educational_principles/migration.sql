CREATE TABLE "MechanicEducationalPrinciple" (
    "sourceId" TEXT NOT NULL REFERENCES "MechanicKnowledgeSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "key" TEXT NOT NULL,
    "principle" TEXT NOT NULL,
    "locator" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "limitation" TEXT NOT NULL,
    "taskIds" TEXT[] NOT NULL,
    PRIMARY KEY ("sourceId", "key")
);
