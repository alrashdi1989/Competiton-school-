import { Injectable, signal } from '@angular/core';
import { HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';

/** Bumps `tick` whenever the server says the competition changed; pages reload their data on it. */
@Injectable({ providedIn: 'root' })
export class Live {
  readonly tick = signal(0);
  readonly online = signal(true);
  private hub = new HubConnectionBuilder()
    .withUrl('/hubs/competition')
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Warning)
    .build();

  constructor() {
    this.hub.on('changed', () => this.bump());
    this.hub.onreconnecting(() => this.online.set(false));
    this.hub.onreconnected(() => { this.online.set(true); this.bump(); });
    this.hub.onclose(() => { this.online.set(false); setTimeout(() => this.connect(), 5000); });
    this.connect();
    // Safety net if a push is missed: refresh every 20 s.
    setInterval(() => this.bump(), 20000);
  }

  private bump() { this.tick.update(n => n + 1); }

  private async connect() {
    if (this.hub.state !== HubConnectionState.Disconnected) return;
    try { await this.hub.start(); this.online.set(true); this.bump(); }
    catch { this.online.set(false); setTimeout(() => this.connect(), 5000); }
  }
}
