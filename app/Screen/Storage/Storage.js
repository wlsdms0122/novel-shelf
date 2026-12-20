import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { moment } from "../../UI/Format/Format.js";

// What this device keeps for reading offline, and the update row of the settings. The row updates when some episode is missing, and checks for updates otherwise.
export class Storage {
  // `check` resolves to a sentence about what it found; `notify` shows a sentence.
  constructor({ update, check, notify }) {
    this.update = update;
    this.check = check;
    this.notify = notify;
    this.state = { saved: 0, total: 0 };
    this.busy = "";
    this.ring = element("span", { class: "saved-ring", "aria-hidden": "true" });
    this.button = element("a", { class: "round glass saved-button", href: "#/settings", "aria-label": "설정" }, icon("settings"), this.ring);
    this.row = element("button", { type: "button", class: "row link update-row", onclick: () => this.act() });
    this.render();
  }

  get missing() {
    return this.state.saved < this.state.total;
  }

  // Follows the saving after a list change until every episode is saved.
  async follow(novels) {
    const token = (this.token = {});
    for (let tries = 0; tries < 60 && token === this.token; tries += 1) {
      this.state = await this.update.saved(novels);
      this.show();
      if (!this.missing) return;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  show() {
    const { saved, total } = this.state;
    this.button.style.setProperty("--fill", String(total ? saved / total : 0));
    this.button.classList.toggle("saving", this.missing);
    this.render();
  }

  render() {
    this.row.disabled = Boolean(this.busy);
    const parts = [
      element("span", { class: "row-label" }, "업데이트", this.missing ? element("span", { class: "badge" }, "NEW") : null),
      element("span", { class: "row-detail" }, this.busy || moment(this.update.checked) || "확인 안 함"),
      this.busy ? element("span", { class: "spinner", "aria-hidden": "true" }) : null,
    ];
    this.row.replaceChildren(...parts.filter(Boolean));
  }

  act() {
    if (this.busy) return;
    if (this.missing) this.saveAll();
    else this.runCheck();
  }

  async runCheck() {
    this.busy = "확인하는 중";
    this.render();
    const result = await this.check();
    this.busy = "";
    this.render();
    this.notify(result);
  }

  async saveAll() {
    this.busy = "받는 중";
    this.render();
    if (await this.update.saveAll()) return location.reload();
    this.busy = "";
    this.render();
    this.notify("인터넷에 연결되지 않아 받지 못했어요");
  }
}
