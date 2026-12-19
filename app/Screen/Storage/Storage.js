import { element } from "../../UI/Element/Element.js";
import { icon } from "../../UI/Icon/Icon.js";
import { Sheet } from "../../UI/Sheet/Sheet.js";
import { group } from "../../UI/Control/Control.js";
import { bytes, moment } from "../../UI/Format/Format.js";

// What this device keeps for reading offline, and checking for new episodes and a new version of the app.
export class Storage {
  constructor({ update, check }) {
    this.update = update;
    this.check = check;
    this.state = { saved: 0, total: 0, bytes: 0 };
    this.result = "";
    this.busy = false;
    this.ring = element("span", { class: "saved-ring", "aria-hidden": "true" });
    this.button = element("button", { type: "button", class: "round glass saved-button", "aria-label": "저장과 업데이트", onclick: () => this.open() }, icon("saved"), this.ring);
    this.sheet = new Sheet({ title: "저장과 업데이트" });
    this.node = this.sheet.node;
  }

  open() {
    this.render();
    this.sheet.open();
  }

  // Follows the saving after a list change until every episode is saved.
  async follow(novels) {
    const token = (this.token = {});
    for (let tries = 0; tries < 60 && token === this.token; tries += 1) {
      this.state = await this.update.saved(novels);
      this.show();
      if (this.state.saved === this.state.total) return;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  show() {
    const { saved, total } = this.state;
    this.button.style.setProperty("--fill", String(total ? saved / total : 0));
    this.button.classList.toggle("saving", saved < total);
    if (this.sheet.isOpen) this.render();
  }

  render() {
    const { saved, total } = this.state;
    const complete = total > 0 && saved === total;
    const status = element("div", { class: "storage-status" },
      element("span", { class: `storage-ring${complete ? " complete" : ""}`, style: `--fill: ${total ? saved / total : 0}` }, complete ? icon("check") : null),
      element("div", {},
        element("p", { class: "storage-title" }, complete ? `${total}화 모두 저장됨` : `저장하는 중 ${saved}/${total}화`),
        element("p", { class: "meta" }, complete ? `${this.state.bytes ? `${bytes(this.state.bytes)} · ` : ""}인터넷 없이도 읽을 수 있어요` : "이 화면을 열어 두면 계속 받아요")));
    const checkButton = element("button", { type: "button", class: "primary", disabled: this.busy, onclick: () => this.runCheck() },
      this.busy ? element("span", { class: "spinner", "aria-hidden": "true" }) : null,
      element("span", {}, this.busy ? "확인하는 중" : "업데이트 확인"));
    this.sheet.body.replaceChildren(
      status,
      group([
        { label: "마지막 확인", detail: moment(this.update.checked) || "아직 안 함" },
        { label: "앱 버전", detail: this.update.build || "개발판" },
      ]),
      element("div", { class: "storage-actions" },
        checkButton,
        this.result ? element("p", { class: "storage-result meta", role: "status" }, this.result) : null,
        element("button", { type: "button", class: "plain", disabled: this.busy, onclick: () => this.runSaveAll() }, "모두 다시 받기")));
  }

  async runCheck() {
    this.busy = true;
    this.result = "";
    this.render();
    this.result = await this.check();
    this.busy = false;
    this.render();
  }

  async runSaveAll() {
    this.busy = true;
    this.result = "";
    this.render();
    if (await this.update.saveAll()) return location.reload();
    this.busy = false;
    this.result = "인터넷에 연결되지 않아 받지 못했어요";
    this.render();
  }
}
