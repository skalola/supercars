ALTER TABLE "EnterpriseEnquiryConversation"
  ALTER COLUMN "creatorUserId" DROP NOT NULL,
  ADD COLUMN "creatorCredentialId" TEXT,
  ADD COLUMN "credentialEnvironment" TEXT,
  ADD CONSTRAINT "EnterpriseEnquiryConversation_actor_check" CHECK (
    ("creatorUserId" IS NOT NULL AND "creatorCredentialId" IS NULL AND "credentialEnvironment" IS NULL)
    OR ("creatorUserId" IS NULL AND "creatorCredentialId" IS NOT NULL
        AND "credentialEnvironment" IS NOT NULL AND "credentialEnvironment" IN ('test', 'live'))
  );

ALTER TABLE "EnterpriseRecoveryAgentRun"
  ADD COLUMN "actorCredentialId" TEXT,
  ADD CONSTRAINT "EnterpriseRecoveryAgentRun_actor_check" CHECK ("actorUserId" IS NULL OR "actorCredentialId" IS NULL);
