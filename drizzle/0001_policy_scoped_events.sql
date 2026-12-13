UPDATE "risk_events" AS "event"
SET "dedup_key" = "event"."wallet_id" || ':' || COALESCE(("event"."measurements"->>'policySource'), 'default') || ':' || ("event"."measurements"->>'ruleKey') || ':' || ("event"."measurements"->>'subjectKey')
WHERE "event"."dedup_key" = "event"."wallet_id" || ':' || ("event"."measurements"->>'ruleKey') || ':' || ("event"."measurements"->>'subjectKey')
  AND NOT EXISTS (
    SELECT 1 FROM "risk_events" AS "candidate"
    WHERE "candidate"."id" <> "event"."id"
      AND "candidate"."status" = 'open'
      AND "candidate"."dedup_key" = "event"."wallet_id" || ':' || COALESCE(("event"."measurements"->>'policySource'), 'default') || ':' || ("event"."measurements"->>'ruleKey') || ':' || ("event"."measurements"->>'subjectKey')
  );
