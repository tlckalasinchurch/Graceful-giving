import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { FilterBar } from "./CommonUI";

/** "/" focuses the search box and Esc clears it (audit F-12). */
function Harness({ extra }: { extra?: React.ReactNode }) {
  const [value, setValue] = useState("");
  return (
    <div>
      <FilterBar
        searchPlaceholder="ค้นหา"
        searchValue={value}
        onSearchChange={setValue}
      />
      <input aria-label="ช่องอื่น" />
      <textarea aria-label="หมายเหตุ" />
      <select aria-label="เลือก">
        <option>a</option>
      </select>
      <div
        contentEditable
        suppressContentEditableWarning
        aria-label="แก้ไขได้"
      />
      <button>ปุ่ม</button>
      {extra}
    </div>
  );
}

const box = () => screen.getByRole("searchbox", { name: "ค้นหา" });

describe("FilterBar keyboard", () => {
  it("announces the shortcut", () => {
    render(<Harness />);
    expect(box()).toHaveAttribute("aria-keyshortcuts", "/");
  });

  it("'/' moves focus to the search box and does not type a slash", () => {
    render(<Harness />);
    screen.getByRole("button", { name: "ปุ่ม" }).focus();
    const notCancelled = fireEvent.keyDown(document.body, { key: "/" });
    expect(notCancelled).toBe(false); // default action prevented
    expect(box()).toHaveFocus();
    expect(box()).toHaveValue("");
  });

  it.each([
    ["an input", () => screen.getByLabelText("ช่องอื่น")],
    ["a textarea", () => screen.getByLabelText("หมายเหตุ")],
    ["a select", () => screen.getByLabelText("เลือก")],
    ["a contenteditable", () => screen.getByLabelText("แก้ไขได้")],
  ])("'/' does not take focus while the person is typing in %s", (_n, get) => {
    render(<Harness />);
    const el = get();
    el.focus();
    const notCancelled = fireEvent.keyDown(el, { key: "/" });
    expect(notCancelled).toBe(true); // the slash is typed as normal
    expect(el).toHaveFocus();
  });

  it("'/' typed in the search box is a normal character", () => {
    render(<Harness />);
    box().focus();
    expect(fireEvent.keyDown(box(), { key: "/" })).toBe(true);
  });

  it.each([["ctrlKey"], ["metaKey"], ["altKey"]])(
    "ignores '/' with %s held",
    mod => {
      render(<Harness />);
      expect(fireEvent.keyDown(document.body, { key: "/", [mod]: true })).toBe(
        true
      );
      expect(box()).not.toHaveFocus();
    }
  );

  it("ignores '/' while a dialog is open", () => {
    render(<Harness extra={<div role="dialog" aria-label="ยืนยัน" />} />);
    expect(fireEvent.keyDown(document.body, { key: "/" })).toBe(true);
    expect(box()).not.toHaveFocus();
  });

  it("ignores '/' during IME composition", () => {
    render(<Harness />);
    expect(
      fireEvent.keyDown(document.body, { key: "/", isComposing: true })
    ).toBe(true);
    expect(box()).not.toHaveFocus();
  });

  it("Esc clears the text first and keeps the focus", () => {
    render(<Harness />);
    box().focus();
    fireEvent.change(box(), { target: { value: "สมชาย" } });
    expect(box()).toHaveValue("สมชาย");
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(box()).toHaveValue("");
    expect(box()).toHaveFocus();
  });

  it("Esc with nothing to clear leaves the box", () => {
    render(<Harness />);
    box().focus();
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(box()).not.toHaveFocus();
  });

  it("Esc does nothing during IME composition", () => {
    render(<Harness />);
    box().focus();
    fireEvent.change(box(), { target: { value: "ส" } });
    fireEvent.keyDown(box(), { key: "Escape", isComposing: true });
    expect(box()).toHaveValue("ส");
  });

  it("the Esc that clears the box does not reach a parent dialog handler", () => {
    let parentSaw = false;
    render(
      <div onKeyDown={() => (parentSaw = true)}>
        <Harness />
      </div>
    );
    box().focus();
    fireEvent.change(box(), { target: { value: "x" } });
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(parentSaw).toBe(false);
  });
});
