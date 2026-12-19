import NavigationMenu from "./NavigationMenu";
import { linkItem, listItem } from "../testData";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

describe("<NavigationMenu>", () => {
  it("renders nothing for an item without link and sub items", () => {
    render(<NavigationMenu items={[linkItem({ link: {} })]} />);
    expect(screen.queryByText(linkItem().label!)).not.toBeInTheDocument();
  });

  it("renders a link item as link", () => {
    render(<NavigationMenu items={[linkItem()]} />);
    const link = screen.getByRole("link", { name: linkItem().label });
    expect(link).toHaveAttribute("href", linkItem().link!.href);
  });

  it("renders a list item as menu that opens on hover", async () => {
    const list = listItem();
    render(<NavigationMenu items={[list]} />);

    const subItems = list.items!;
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    await userEvent.hover(screen.getByRole("button", { name: list.label }));

    for (const item of subItems) {
      const link = await screen.findByRole("link", { name: item.label });
      expect(link).toHaveAttribute("href", item.link!.href);
    }
  });
});
