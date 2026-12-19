import Input from "./Input";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { ReactElement } from "react";

// minimal react-hook-form wrapper (old Cypress renderInForm)
const renderInForm = (ui: ReactElement) => {
  const onSubmit = jest.fn();
  const Wrap = () => {
    const methods = useForm();
    return (
      <FormProvider {...methods}>
        <form aria-label="form" onSubmit={methods.handleSubmit(onSubmit)}>
          {ui}
        </form>
      </FormProvider>
    );
  };
  render(<Wrap />);
  const submit = () => fireEvent.submit(screen.getByRole("form"));
  return { onSubmit, submit };
};

describe("<Input>", () => {
  it("renders the label for the input", () => {
    renderInForm(<Input name="test" label="Test" />);
    expect(screen.getByLabelText("Test")).toHaveAttribute("id", "test");
  });

  it("renders the description", () => {
    renderInForm(<Input name="test" label="Test" description="Beschreibung" />);
    expect(screen.getByText("Beschreibung")).toBeInTheDocument();
  });

  it("submits the typed value", async () => {
    const { onSubmit, submit } = renderInForm(
      <Input name="test" label="Test" />
    );
    await userEvent.type(screen.getByLabelText("Test"), "bla");
    submit();
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toEqual({ test: "bla" });
  });
});
