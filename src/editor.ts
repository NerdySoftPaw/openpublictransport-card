import { LitElement, html, css } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { CardConfig, HomeAssistant } from "./types";
import { DEFAULT_CONFIG } from "./const";
import { localize } from "./localize";
import { isOptSensor, detectModel } from "./detect";

@customElement("openpublictransport-card-editor")
export class OpenpublictransportCardEditor extends LitElement {
  static styles = css`
    .card-config {
      padding: 16px;
    }
    .config-row {
      display: flex;
      flex-direction: column;
      margin-bottom: 16px;
    }
    .config-row label {
      font-weight: 500;
      margin-bottom: 4px;
      font-size: 14px;
    }
    .toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 0;
    }
    .toggle-row label {
      font-weight: 400;
    }
    ha-entity-picker,
    ha-textfield {
      width: 100%;
    }
    select {
      width: 100%;
      padding: 8px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color, #333);
      font-size: 14px;
    }
    .section-title {
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      opacity: 0.6;
      margin: 16px 0 8px;
    }
    .filter-note {
      font-size: 13px;
      line-height: 1.4;
      opacity: 0.8;
      padding: 12px;
      border-radius: 4px;
      border: 1px solid var(--divider-color, #ccc);
      background: var(--secondary-background-color, transparent);
    }
  `;

  @property({ attribute: false }) hass!: HomeAssistant;
  @state() private _config!: CardConfig;

  public setConfig(config: CardConfig): void {
    this._config = { ...DEFAULT_CONFIG, ...config } as CardConfig;
  }

  private _fireConfigChanged(): void {
    const event = new CustomEvent("config-changed", {
      detail: { config: this._config },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(event);
  }

  private _entityChanged(ev: CustomEvent): void {
    if (!this._config) return;
    const value = (ev.detail?.value as string) ?? "";
    this._config = { ...this._config, entity: value };
    this._fireConfigChanged();
  }

  // ha-entity-picker passes the state object; platform matching happens inside
  // isOptSensor via the hass.entities closure.
  private _entityFilter = (entity: { entity_id: string }): boolean =>
    isOptSensor(this.hass, entity.entity_id);

  private _layoutChanged(ev: Event): void {
    const target = ev.target as any;
    const value = target.value;
    if (!this._config || !value) return;
    this._config = { ...this._config, layout: value };
    this._fireConfigChanged();
  }

  private _themeChanged(ev: Event): void {
    const target = ev.target as any;
    const value = target.value;
    if (!this._config || !value) return;
    this._config = { ...this._config, theme: value };
    this._fireConfigChanged();
  }

  private _timeFormatChanged(ev: Event): void {
    const value = (ev.target as HTMLSelectElement).value as CardConfig["time_format"];
    if (!this._config || !value) return;
    this._config = { ...this._config, time_format: value };
    this._fireConfigChanged();
  }

  private _maxDeparturesChanged(ev: Event): void {
    if (!this._config) return;
    const target = ev.target as HTMLInputElement;
    const value = parseInt(target.value, 10);
    if (isNaN(value) || value < 1) return;
    this._config = { ...this._config, max_departures: value };
    this._fireConfigChanged();
  }

  private _toggleChanged(configKey: keyof CardConfig): (ev: CustomEvent) => void {
    return (ev: CustomEvent) => {
      if (!this._config) return;
      this._config = {
        ...this._config,
        [configKey]: (ev.target as HTMLInputElement).checked,
      };
      this._fireConfigChanged();
    };
  }

  protected render() {
    if (!this.hass || !this._config) {
      return html``;
    }

    const lang = this.hass.language;
    return html`
      <div class="card-config">
        <div class="config-row">
          <label>${localize(lang, "entity")}</label>
          <ha-entity-picker
            .hass=${this.hass}
            .value=${this._config.entity}
            .includeDomains=${["sensor"]}
            .entityFilter=${this._entityFilter}
            allow-custom-entity
            @value-changed=${this._entityChanged}
          ></ha-entity-picker>
        </div>

        <div class="config-row">
          <label>${localize(lang, "layout")}</label>
          <select .value=${this._config.layout} @change=${this._layoutChanged}>
            <option value="table" ?selected=${this._config.layout === "table"}>${localize(lang, "table_layout")}</option>
            <option value="compact" ?selected=${this._config.layout === "compact"}>${localize(lang, "compact_layout")}</option>
            <option value="trip" ?selected=${this._config.layout === "trip"}>${localize(lang, "trip_layout")}</option>
            <option value="next" ?selected=${this._config.layout === "next"}>${localize(lang, "next_layout")}</option>
          </select>
        </div>

        <div class="config-row">
          <label>${localize(lang, "theme")}</label>
          <select .value=${this._config.theme} @change=${this._themeChanged}>
            <option value="auto" ?selected=${this._config.theme === "auto"}>Auto</option>
            <option value="dark" ?selected=${this._config.theme === "dark"}>Dark</option>
            <option value="light" ?selected=${this._config.theme === "light"}>Light</option>
            <option value="ha" ?selected=${this._config.theme === "ha"}>${localize(lang, "theme_ha")}</option>
          </select>
        </div>

        <div class="config-row">
          <label>${localize(lang, "time_format")}</label>
          <select .value=${this._config.time_format ?? "auto"} @change=${this._timeFormatChanged}>
            <option value="auto" ?selected=${(this._config.time_format ?? "auto") === "auto"}>
              ${localize(lang, "time_format_auto")}
            </option>
            <option value="24h" ?selected=${this._config.time_format === "24h"}>24h (13:05)</option>
            <option value="12h" ?selected=${this._config.time_format === "12h"}>12h (1:05 PM)</option>
          </select>
        </div>

        <div class="config-row">
          <label>${localize(lang, "max_departures")}</label>
          <ha-textfield
            type="number"
            .value=${String(this._config.max_departures)}
            min="1"
            max="50"
            @change=${this._maxDeparturesChanged}
          ></ha-textfield>
        </div>

        <div class="section-title">${localize(lang, "display_options")}</div>

        <div class="toggle-row">
          <label>${localize(lang, "show_header")}</label>
          <ha-switch
            .checked=${this._config.show_header}
            @change=${this._toggleChanged("show_header")}
          ></ha-switch>
        </div>

        <div class="toggle-row">
          <label>${localize(lang, "show_platform")}</label>
          <ha-switch
            .checked=${this._config.show_platform}
            @change=${this._toggleChanged("show_platform")}
          ></ha-switch>
        </div>

        <div class="toggle-row">
          <label>${localize(lang, "show_delay")}</label>
          <ha-switch
            .checked=${this._config.show_delay}
            @change=${this._toggleChanged("show_delay")}
          ></ha-switch>
        </div>

        <div class="toggle-row">
          <label>${localize(lang, "show_realtime")}</label>
          <ha-switch
            .checked=${this._config.show_realtime_indicator}
            @change=${this._toggleChanged("show_realtime_indicator")}
          ></ha-switch>
        </div>

        ${this._config.layout === "table"
          ? html`
              <div class="toggle-row">
                <label>${localize(lang, "show_notices")}</label>
                <ha-switch
                  .checked=${this._config.show_notices !== false}
                  @change=${this._toggleChanged("show_notices")}
                ></ha-switch>
              </div>

              <div class="toggle-row">
                <label>${localize(lang, "show_disruption_banner")}</label>
                <ha-switch
                  .checked=${this._config.show_disruption_banner !== false}
                  @change=${this._toggleChanged("show_disruption_banner")}
                ></ha-switch>
              </div>
            `
          : ""}

        <div class="toggle-row">
          <label>${localize(lang, "show_data_age")}</label>
          <ha-switch
            .checked=${this._config.show_data_age === true}
            @change=${this._toggleChanged("show_data_age")}
          ></ha-switch>
        </div>

        ${this._isTripEntity() ? this._renderTripFilterNote(lang) : this._renderFilters(lang)}
      </div>
    `;
  }

  /** True when the selected entity reports connections rather than departures. */
  private _isTripEntity(): boolean {
    if (!this.hass || !this._config?.entity) return false;
    return detectModel(this.hass, this._config.entity) === "trip";
  }

  // A trip sensor reports one connection plus a few alternatives, and the
  // alternatives carry no line at all — so the card cannot filter a journey the
  // way it filters a departure board. The integration does it on the device,
  // where a filtered-out connection can be replaced by the next one. The entity
  // decides this, not the layout: "next" reads a connection too (issue #9).
  private _renderTripFilterNote(lang: string) {
    return html`
      <div class="section-title">${localize(lang, "filters")}</div>
      <div class="filter-note">${localize(lang, "trip_filter_note")}</div>
    `;
  }

  private _renderFilters(lang: string) {
    return html`
        <div class="section-title">${localize(lang, "line_filter")}</div>
        <div class="config-row">
          <ha-textfield
            type="text"
            .value=${this._config.line_filter || ""}
            placeholder="U6, S1, RE5"
            helper=${localize(lang, "line_filter_hint")}
            @change=${(ev: Event) => {
              if (!this._config) return;
              this._config = { ...this._config, line_filter: (ev.target as HTMLInputElement).value };
              this._fireConfigChanged();
            }}
            style="width:100%"
          ></ha-textfield>
        </div>

        <div class="section-title">${localize(lang, "destination_filter")}</div>
        <div class="config-row">
          <ha-textfield
            type="text"
            .value=${this._config.destination_filter || ""}
            placeholder="Duisburg, Flughafen"
            helper=${localize(lang, "destination_filter_hint")}
            @change=${(ev: Event) => {
              if (!this._config) return;
              this._config = { ...this._config, destination_filter: (ev.target as HTMLInputElement).value };
              this._fireConfigChanged();
            }}
            style="width:100%"
          ></ha-textfield>
        </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "openpublictransport-card-editor": OpenpublictransportCardEditor;
  }
}
