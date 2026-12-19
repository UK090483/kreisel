import ProfileForm from "./ProfileForm";
import { memberFields, profileFields } from "./Fields";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";

const editable = (fields: { name: string; type: string; title: string }[]) =>
  fields.filter((field) => !["email", "image"].includes(field.name));

const allFieldNames = [
  ...editable(memberFields),
  ...editable(profileFields),
  { name: "wantsPublicProfile" },
].map((field) => field.name);

const testValues: Record<string, string> = {
  practice: "testPractice",
  street: "testStreet",
  zipCode: "17000",
  city: "testCity",
  phone: "+45 53856002",
  mobile: "+45 53856002",
  website: "https://github.com/",
  description: "testDescription",
  focusOther: "testFocusOther",
  qualification: "testQualification",
};

const approvedProfile = {
  name: "Name",
  firstName: "Vorname",
  wantsPublicProfile: true,
};

const renderForm = (props?: Partial<ComponentProps<typeof ProfileForm>>) =>
  render(<ProfileForm profile={{}} {...props} />);

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ data: {} }),
  });
  global.fetch = fetchMock;
  jest.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const sentBody = async () => {
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("api/profile");
  return JSON.parse(init.body);
};

const submit = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Speichern" }));

describe("<ProfileForm />", () => {
  it("renders nothing without a profile", () => {
    const { container } = render(<ProfileForm />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders only inputs that belong to a profile field", () => {
    const { container } = renderForm({
      allowProfile: true,
      profile: approvedProfile,
    });
    const inputs = container.querySelectorAll('[data-test-id^="input_"]');
    expect(inputs.length).toBeGreaterThan(0);
    inputs.forEach((input) => {
      const name = input.getAttribute("data-test-id")!.replace("input_", "");
      expect(allFieldNames).toContain(name);
    });
  });

  it("asks for the name while first name and name are missing", () => {
    const { container } = renderForm();
    expect(container.querySelector("#announcement")).not.toBeNull();
  });

  it("hides the announcement once the name is known", () => {
    const { container } = renderForm({
      profile: { name: "Name", firstName: "Vorname" },
    });
    expect(container.querySelector("#announcement")).toBeNull();
  });

  it.each(editable(memberFields).map((field) => field.name))(
    "renders member field %s",
    (name) => {
      const { container } = renderForm();
      expect(container.querySelector(`#${name}`)).not.toBeNull();
    }
  );

  it("hides the profile fields until the profile is approved", () => {
    const { container } = renderForm({
      allowProfile: false,
      profile: approvedProfile,
    });
    expect(container.querySelector("#practice")).toBeNull();
    expect(
      screen.getByText(/Es wird geprüft ob Sie für ein öffentliches Profil/)
    ).toBeInTheDocument();
  });

  it.each(Object.entries(testValues))(
    "sends text field %s",
    async (name, value) => {
      const user = userEvent.setup();
      const { container } = renderForm({
        allowProfile: true,
        profile: approvedProfile,
      });
      await user.type(container.querySelector(`#${name}`)!, value);
      await submit(user);
      expect((await sentBody())[name]).toBe(value);
    }
  );

  it.each(["focus", "degree", "membership"])(
    "sends dropdown %s",
    async (name) => {
      const user = userEvent.setup();
      const { container } = renderForm({
        allowProfile: true,
        profile: approvedProfile,
      });
      await user.click(container.querySelector(`#${name}`)!);
      const [first] = within(screen.getByRole("listbox")).getAllByRole(
        "option"
      );
      await user.click(first);
      await submit(user);
      expect((await sentBody())[name]).toHaveLength(1);
    }
  );

  it("sends the internship switch", async () => {
    const user = userEvent.setup();
    const { container } = renderForm({
      allowProfile: true,
      profile: approvedProfile,
    });
    await user.click(container.querySelector("#offersInternship")!);
    await submit(user);
    expect((await sentBody()).offersInternship).toBe(true);
  });

  it("shows an error when the request fails", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const user = userEvent.setup();
    const { container } = renderForm({
      allowProfile: true,
      profile: approvedProfile,
    });
    await user.type(container.querySelector("#city")!, "testCity");
    await submit(user);
    await waitFor(() =>
      expect(container.querySelector("#errorMessage")).not.toBeNull()
    );
  });

  it("shows an error when the server rejects the save", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });
    const user = userEvent.setup();
    const { container } = renderForm({
      allowProfile: true,
      profile: approvedProfile,
    });
    await user.type(container.querySelector("#city")!, "testCity");
    await submit(user);
    await waitFor(() =>
      expect(container.querySelector("#errorMessage")).not.toBeNull()
    );
  });
});
