import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { group } from "../../UI/Control/Control.js";
import { bytes, moment } from "../../UI/Format/Format.js";

// What this device keeps for reading offline, and updates. Its one action checks for updates, or downloads everything again while some episode is missing.
export class Storage {
  constructor({ update, check }) {
    this.update = update;
    this.check = check;
    this.state = { saved: 0, total: 0, bytes: 0 };
    this.result = "";
    this.busy = "";
    this.ring = element("span", { class: "saved-ring", "aria-hidden": "true" });
    this.button = element("a", { class: "round glass saved-button", href: "#/settings", "aria-label": "설정" }, icon("settings"), this.ring);
    this.section = element("section", { class: "storage" });
    this.summary = element("span", {});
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
    const { saved, total } = this.state;
    const complete = total > 0 && !this.missing;
    const status = element("div", { class: "storage-status" },
      element("span", { class: `storage-ring${complete ? " complete" : ""}`, style: `--fill: ${total ? saved / total : 0}` }, complete ? icon("check") : null),
      element("div", {},
        element("p", { class: "storage-title" }, complete ? `${total}화 모두 저장됨` : `저장하는 중 ${saved}/${total}화`),
        element("p", { class: "meta" }, complete ? `${this.state.bytes ? `${bytes(this.state.bytes)} · ` : ""}인터넷 없이도 읽을 수 있어요` : "업데이트를 누르면 모두 다시 받아요")));
    this.summary.textContent = complete ? `${total}화 저장됨` : this.missing ? `저장하는 중 ${saved}/${total}화` : "";
    const label = this.busy || (this.missing ? "업데이트" : "업데이트 확인");
    const action = element("button", { type: "button", class: "primary", disabled: Boolean(this.busy), onclick: () => (this.missing ? this.saveAll() : this.runCheck()) },
      this.busy ? element("span", { class: "spinner", "aria-hidden": "true" }) : null,
      element("span", {}, label));
    this.section.replaceChildren(
      element("div", { class: "group-body storage-card" },
        status,
        action,
        this.result ? element("p", { class: "storage-result meta", role: "status" }, this.result) : null),
      group([{ label: "마지막 확인", detail: moment(this.update.checked) || "아직 안 함" }]));
  }

  async runCheck() {
    this.busy = "확인하는 중";
    this.result = "";
    this.render();
    this.result = await this.check();
    this.busy = "";
    this.render();
  }

  async saveAll() {
    this.busy = "받는 중";
    this.result = "";
    this.render();
    if (await this.update.saveAll()) return location.reload();
    this.busy = "";
    this.result = "인터넷에 연결되지 않아 받지 못했어요";
    this.render();
  }
}
