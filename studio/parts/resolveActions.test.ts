import { resolveActions } from "./resolveActions";
import type { DocumentActionComponent, DocumentActionsContext } from "sanity";

// sanity is ESM-only, keep it out of the CJS jest run
jest.mock("sanity", () => ({ useDocumentOperation: jest.fn() }));

const mitgliederPageId = "84c459c1-6443-45ec-b8be-131441a8efd4";
const mitgliederPageTypeId = "bc359bcc-db23-4283-bc9f-591e3a9f44a3";
const actions = [
  "delete",
  "discardChanges",
  "duplicate",
  "restore",
  "publish",
  "unpublish",
];

const run = (context: Partial<DocumentActionsContext>) => {
  const testContext = {
    documentId: "any",
    schemaType: "any",
    ...context,
  } as DocumentActionsContext;
  const res = resolveActions(
    actions.map((i) => ({ action: i })) as DocumentActionComponent[],
    testContext
  );
  return res.map((i) => i.action);
};

const createOrDeleteActions = ["unpublish", "duplicate", "delete"];

describe("resolve Actions", () => {
  it.each(actions)("should return %s action", (action) => {
    expect(run({ schemaType: "any", documentId: "any" })).toContain(action);
  });
  it.each(createOrDeleteActions)(
    "should disallow %s for config siteConfig",
    (action) => {
      expect(run({ schemaType: "siteConfig" })).not.toContain(action);
    }
  );
  it.each(createOrDeleteActions)(
    "should disallow %s for mitglieder PageType",
    (action) => {
      expect(run({ documentId: mitgliederPageTypeId })).not.toContain(action);
    }
  );
  it.each(createOrDeleteActions)(
    "should disallow %s for mitglieder Page",
    (action) => {
      expect(run({ documentId: mitgliederPageId })).not.toContain(action);
    }
  );
  it("should not allow members to be duplicated", () => {
    expect(run({ schemaType: "member" })).not.toContain("duplicate");
  });
  it.each(["delete", "discardChanges", "publish", "unpublish", "restore"])(
    "should keep %s for members",
    (action) => {
      expect(run({ schemaType: "member" })).toContain(action);
    }
  );
  it("should put the approve action first for members", () => {
    const res = resolveActions(
      actions.map((i) => ({ action: i })) as DocumentActionComponent[],
      { documentId: "any", schemaType: "member" } as DocumentActionsContext
    );
    expect(res).toHaveLength(6);
    expect(res[0].action).toBeUndefined();
    expect(res[0].name).toBe("ApproveAction");
  });
});
