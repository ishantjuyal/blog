// The static panels set the initial state. Only show the controls once they work.
for (const group of document.querySelectorAll<HTMLElement>("[data-story-choices]")) {
  const options = Array.from(group.querySelectorAll("button"), button => ({
    button,
    panel: document.querySelector<HTMLElement>("#" + button.getAttribute("aria-controls"))!,
  }));
  const canClear = group.dataset.storyChoices === "question";

  for (const option of options) {
    option.button.setAttribute("aria-pressed", String(!option.panel.hidden));
    option.button.addEventListener("click", () => {
      const clear = canClear && !option.panel.hidden;
      for (const { button, panel } of options) {
        const selected = !clear && button === option.button;
        button.setAttribute("aria-pressed", String(selected));
        panel.hidden = !selected;
      }
    });
  }
  group.hidden = false;
}
