CREATE TABLE "EnterpriseReviewUsageReceipt" (
    "credentialId" TEXT NOT NULL REFERENCES "EnterpriseApiCredential"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "keyHash" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    PRIMARY KEY ("credentialId", "keyHash")
);
