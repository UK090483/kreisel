import { DropdownInput } from "./Dropdown";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, UseFormProps } from "react-hook-form";

const testItems = Array.from(Array(5).keys()).map((index) => ({
  value: `value_${index}`,
  title: `title_${index}`,
}));

// minimal react-hook-form wrapper (old Cypress renderInForm)
const renderDropdown = (formProps?: UseFormProps) => {
  const onSubmit = jest.fn();
  const Wrap = () => {
    const methods = useForm(formProps);
    return (
      <FormProvider {...methods}>
        <form aria-label="form" onSubmit={methods.handleSubmit(onSubmit)}>
          <DropdownInput label="Test Field" name="test" items={testItems} />
        </form>
      </FormProvider>
    );
  };
  render(<Wrap />);

  // resolves with the values of this submit
  const submit = async () => {
    const calls = onSubmit.mock.calls.length;
    fireEvent.submit(screen.getByRole("form"));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(calls + 1));
    return onSubmit.mock.calls[calls][0];
  };
  const combobox = () => screen.getByRole("combobox");
  const option = (title: string) => screen.getByRole("option", { name: title });
  return { submit, combobox, option };
};

describe("<DropdownInput>", () => {
  it("shows the placeholder and submits no value", async () => {
    const { submit, combobox } = renderDropdown();
    expect(combobox()).toHaveTextContent("bitte wählen");
    expect(await submit()).toEqual({ test: undefined });
  });

  it("selects and deselects multiple values", async () => {
    const { submit, combobox, option } = renderDropdown();
    await userEvent.click(combobox());

    for (const item of testItems) {
      await userEvent.click(option(item.title));
      expect(option(item.title)).toHaveAttribute("aria-selected", "true");
      expect(combobox()).toHaveTextContent(item.title);
    }
    await userEvent.click(combobox());

    expect(await submit()).toEqual({ test: testItems.map((i) => i.value) });

    await userEvent.click(combobox());
    await userEvent.click(option("title_1"));
    expect(option("title_1")).toHaveAttribute("aria-selected", "false");

    expect(await submit()).toEqual({
      test: testItems.filter((i) => i.title !== "title_1").map((i) => i.value),
    });
  });

  it("uses initial values", async () => {
    const { submit, combobox, option } = renderDropdown({
      values: { test: ["value_1", "value_3"] },
    });
    expect(combobox()).toHaveTextContent("title_1");
    expect(combobox()).toHaveTextContent("title_3");
    expect(combobox()).not.toHaveTextContent("bitte wählen");

    expect(await submit()).toEqual({ test: ["value_1", "value_3"] });

    await userEvent.click(combobox());
    await userEvent.click(option("title_1"));

    expect(await submit()).toEqual({ test: ["value_3"] });
  });
});
