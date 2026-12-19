import { memberFields, profileFields } from "./Fields";
import { schema } from "./validation";

// The form, the Sanity fields and the yup schema are maintained separately.
// These checks catch a field added in one place but not the others.
const fieldNames = [
  ...memberFields,
  ...profileFields,
  { name: "wantsPublicProfile" },
]
  .map((field) => field.name)
  // email is the login and not editable; image has its own upload route
  .filter((name) => !["email", "image"].includes(name));

const validatedNames = Object.keys(schema.describe().fields);

describe("profile validation schema", () => {
  it.each(fieldNames)("validates field %s", (name) => {
    expect(validatedNames).toContain(name);
  });

  it.each(validatedNames)("validation %s belongs to a field", (name) => {
    expect(fieldNames).toContain(name);
  });
});
