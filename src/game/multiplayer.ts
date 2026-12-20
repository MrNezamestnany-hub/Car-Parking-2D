import type {
  CarBodyType,
  CarCustomization,
  MpRoomState,
  MpRoomSummary,
  RemotePlayerState,
} from './types';

export interface MpCallbacks {
  onRooms?: (rooms: MpRoomSummary[]) => void;
  onRoomJoined?: (room: MpRoomState, selfId: string) => void;
  onRoomLeft?: () => void;
  onRoomError?: (message: string) => void;
  onPlayerJoined?: (player: RemotePlayerState) => void;
  onPlayerLeft?: (playerId: string, hostId: string) => void;
  onPlayerUpdated?: (player: RemotePlayerState) => void;
  onPlayerHonked?: (playerId: string, name: string, x: number, y: number) => void;
  onPlayerFinished?: (playerId: string, name: string, time: number | null, bumps: number) => void;
  onLevelChanged?: (levelIndex: number) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MpCallbacks;
  private selfId = '';
  private roomCode = '';
  private connected = false;
  private reconnectTimer: number | null = null;
  private intentionallyClosed = false;
  private pendingQueue: string[] = [];

  constructor(callbacks: MpCallbacks) {
    this.callbacks = callbacks;
  }

  public getSelfId(): string {
    return this.selfId;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.intentionallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.callbacks.onConnectionChange?.(true);
        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const item = this.pendingQueue.shift();
          if (item) ws.send(item);
        }
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        switch (msg.type) {
          case 'welcome':
            if (typeof msg.playerId === 'string') this.selfId = msg.playerId;
            if (Array.isArray(msg.rooms)) {
              this.callbacks.onRooms?.(msg.rooms as MpRoomSummary[]);
            }
            break;
          case 'rooms:list':
            if (Array.isArray(msg.rooms)) {
              this.callbacks.onRooms?.(msg.rooms as MpRoomSummary[]);
            }
            break;
          case 'room:joined':
            if (msg.room && typeof msg.selfId === 'string') {
              const room = msg.room as MpRoomState;
              this.selfId = msg.selfId;
              this.roomCode = room.code;
              this.callbacks.onRoomJoined?.(room, msg.selfId);
            }
            break;
          case 'room:left':
            this.roomCode = '';
            this.callbacks.onRoomLeft?.();
            break;
          case 'room:error':
            this.callbacks.onRoomError?.(String(msg.error ?? 'Chyba připojení'));
            break;
          case 'player:joined':
            if (msg.player) {
              this.callbacks.onPlayerJoined?.(msg.player as RemotePlayerState);
            }
            break;
          case 'player:left':
            this.callbacks.onPlayerLeft?.(
              String(msg.playerId ?? ''),
              String(msg.hostId ?? '')
            );
            break;
          case 'player:updated':
            if (msg.player) {
              this.callbacks.onPlayerUpdated?.(msg.player as RemotePlayerState);
            }
            break;
          case 'player:honked':
            this.callbacks.onPlayerHonked?.(
              String(msg.playerId ?? ''),
              String(msg.name ?? 'Player'),
              Number(msg.x) || 0,
              Number(msg.y) || 0
            );
            break;
          case 'player:finished':
            this.callbacks.onPlayerFinished?.(
              String(msg.playerId ?? ''),
              String(msg.name ?? 'Player'),
              typeof msg.time === 'number' ? msg.time : null,
              Number(msg.bumps) || 0
            );
            break;
          case 'level:changed':
            this.callbacks.onLevelChanged?.(Number(msg.levelIndex) || 0);
            break;
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.callbacks.onConnectionChange?.(false);
        this.ws = null;
        if (!this.intentionallyClosed) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // Error is followed by close event
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionallyClosed) {
        this.connect();
      }
    }, 3000);
  }

  private send(payload: Record<string, unknown>, queueIfOffline = false): void {
    const raw = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(raw);
      } catch {
        // Ignore
      }
    } else if (queueIfOffline) {
      if (this.pendingQueue.length > 20) this.pendingQueue.shift();
      this.pendingQueue.push(raw);
      this.connect();
    }
  }

  public requestRooms(): void {
    this.send({ type: 'room:list' }, true);
  }

  public createRoom(params: {
    name: string;
    playerName: string;
    levelIndex: number;
    body: CarBodyType;
    color: string;
  }): void {
    this.send({ type: 'room:create', ...params }, true);
  }

  public joinRoom(params: {
    code: string;
    playerName: string;
    body: CarBodyType;
    color: string;
  }): void {
    this.send({ type: 'room:join', ...params }, true);
  }

  public leaveRoom(): void {
    this.roomCode = '';
    this.send({ type: 'room:leave' });
  }

  public changeLevel(levelIndex: number): void {
    this.send({ type: 'room:changeLevel', levelIndex });
  }

  public sendUpdate(state: {
    x: number;
    y: number;
    uhel: number;
    steerAngle: number;
    speed: number;
    body: CarBodyType;
    color: string;
    custom?: Partial<CarCustomization>;
    braking: boolean;
    reversing: boolean;
    sirenOn: boolean;
    damage: number;
    bumps: number;
    levelIndex: number;
  }): void {
    if (!this.roomCode) return;
    this.send({ type: 'player:update', ...state });
  }

  public sendHonk(): void {
    if (!this.roomCode) return;
    this.send({ type: 'player:honk' });
  }

  public sendFinished(time: number, bumps: number): void {
    if (!this.roomCode) return;
    this.send({ type: 'player:finish', time, bumps });
  }

  public destroy(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      this.ws?.close();
    } catch {
      // Ignore
    }
    this.ws = null;
    this.connected = false;
  }
}
