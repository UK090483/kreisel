import Button, { IconButton } from "./Button";
import { renderWithContext } from "../../../tests/renderWithContext";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

describe("<Button>", () => {
  it("renders a button of type button", () => {
    render(<Button>Button</Button>);
    const button = screen.getByRole("button", { name: "Button" });
    expect(button).toHaveAttribute("type", "button");
  });

  it("calls onClick", async () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Button</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("renders an internal link that navigates with the router", async () => {
    const { router } = renderWithContext(<Button href="/test">Link</Button>);
    const link = screen.getByRole("link", { name: "Link" });
    expect(link).toHaveAttribute("href", "/test");
    expect(link).not.toHaveAttribute("target");
    await userEvent.click(link);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith(
      "/test",
      "/test",
      expect.any(Object)
    );
  });

  it("renders an external link in a new tab", () => {
    renderWithContext(
      <Button external href="/test">
        Link
      </Button>
    );
    const link = screen.getByRole("link", { name: "Link" });
    expect(link).toHaveAttribute("href", "/test");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer");
  });
});

describe("<IconButton>", () => {
  it("renders a button with an icon", () => {
    const { container } = render(<IconButton icon="hamburger" />);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
    expect(container.querySelector("button svg")).toBeInTheDocument();
  });

  it("calls onClick", async () => {
    const onClick = jest.fn();
    render(<IconButton onClick={onClick} icon="hamburger" />);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
