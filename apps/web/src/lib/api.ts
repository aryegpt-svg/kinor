/**
 * Data access. The app talks to an `Api`:
 *  - HttpApi  → the Kinor server (accounts, community, review, sharing)
 *  - LocalApi → this device only (used by the single-file preview and as a fallback)
 */
import type {
  Arrangement, ArrangementStatus, Catalog, Library, Report, Song, SongDetail, SongSettings, SongSummary, Songbook, SongbookKind,
  Submission, SubmissionPayload, SubmissionStatus, SubmissionType, User, Artist, AcademyState,
} from '@kinor/core';
import { normalizeAcademy } from '@kinor/core';

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

/** Thrown by LocalApi for features that need the Kinor server. */
export class NeedsServer extends ApiError {
  constructor(feature: string) {
    super(`${feature} needs the Kinor server. This copy of the app keeps everything on your device.`, 501, 'needs-server');
  }
}

export interface LibraryState {
  library: Library;
  mySongs: (SongSummary & { isPrivate: true })[];
}

export interface Api {
  readonly mode: 'server' | 'local';
  catalog(): Promise<Catalog>;
  song(slug: string): Promise<SongDetail>;
  artist(slug: string): Promise<{ artist: Artist; songs: SongSummary[] }>;

  me(): Promise<User | null>;
  register(email: string, password: string, displayName: string): Promise<User>;
  login(email: string, password: string): Promise<User>;
  logout(): Promise<void>;
  updateMe(patch: { displayName?: string; skillLevel?: User['skillLevel'] }): Promise<User>;

  library(): Promise<LibraryState>;
  /** Guitar Academy progress for the signed-in person. */
  academy(): Promise<AcademyState>;
  saveAcademy(state: AcademyState): Promise<AcademyState>;
  setFavourite(songId: string, on: boolean): Promise<void>;
  recordPlay(songId: string, arrangementId?: string): Promise<void>;
  saveSettings(songId: string, settings: SongSettings): Promise<void>;
  saveChordPreference(chordKey: string, frets: string | null): Promise<void>;

  createSongbook(name: string, kind: SongbookKind, description?: string): Promise<Songbook>;
  updateSongbook(id: string, patch: { name?: string; description?: string; kind?: SongbookKind; items?: { songId: string; arrangementId?: string; settings?: SongSettings }[] }): Promise<Songbook>;
  addToSongbook(id: string, songId: string, arrangementId?: string): Promise<Songbook>;
  removeFromSongbook(id: string, songId: string): Promise<Songbook>;
  deleteSongbook(id: string): Promise<void>;
  shareSongbook(id: string, shared: boolean): Promise<Songbook>;
  sharedSongbook(token: string): Promise<Songbook>;

  createPersonalSong(p: SubmissionPayload): Promise<{ song: Song; arrangement: Arrangement }>;
  updatePersonalSong(songId: string, p: SubmissionPayload): Promise<void>;
  deletePersonalSong(songId: string): Promise<void>;

  submit(type: SubmissionType, payload: SubmissionPayload): Promise<Submission>;
  mySubmissions(): Promise<Submission[]>;
  requests(): Promise<Submission[]>;
  rate(arrangementId: string, stars: number): Promise<void>;
  report(arrangementId: string, reason: Report['reason'], details: string): Promise<Report>;

  reviewQueue(status?: SubmissionStatus): Promise<Submission[]>;
  approve(id: string, status: 'community' | 'verified', note?: string): Promise<Submission>;
  reject(id: string, note: string): Promise<Submission>;
  /** 'pending' hides a published arrangement from the public until a reviewer restores it. */
  setArrangementStatus(id: string, status: ArrangementStatus): Promise<void>;
  openReports(): Promise<Report[]>;
  resolveReport(id: string): Promise<void>;
}

export class HttpApi implements Api {
  readonly mode = 'server' as const;
  constructor(private base = '') {}

  private async req<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.base + path, {
        method,
        credentials: 'same-origin',
        headers: { 'X-Kinor-Client': 'web', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError('You appear to be offline. Saved songs still work; changes need a connection.', 0, 'offline');
    }
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status, data.code);
    return data as T;
  }

  catalog() { return this.req<Catalog>('GET', '/api/catalog'); }
  song(slug: string) { return this.req<SongDetail>('GET', `/api/songs/${encodeURIComponent(slug)}`); }
  artist(slug: string) { return this.req<{ artist: Artist; songs: SongSummary[] }>('GET', `/api/artists/${encodeURIComponent(slug)}`); }

  async me() { return (await this.req<{ user: User | null }>('GET', '/api/auth/me')).user; }
  async register(email: string, password: string, displayName: string) { return (await this.req<{ user: User }>('POST', '/api/auth/register', { email, password, displayName })).user; }
  async login(email: string, password: string) { return (await this.req<{ user: User }>('POST', '/api/auth/login', { email, password })).user; }
  async logout() { await this.req('POST', '/api/auth/logout'); }
  async updateMe(patch: { displayName?: string; skillLevel?: User['skillLevel'] }) { return (await this.req<{ user: User }>('PATCH', '/api/me', patch)).user; }

  library() { return this.req<LibraryState>('GET', '/api/library'); }
  async academy() { return normalizeAcademy((await this.req<{ academy: unknown }>('GET', '/api/academy')).academy); }
  async saveAcademy(state: AcademyState) { return normalizeAcademy((await this.req<{ academy: unknown }>('PUT', '/api/academy', { academy: state })).academy); }
  async setFavourite(songId: string, on: boolean) { await this.req(on ? 'PUT' : 'DELETE', `/api/favourites/${encodeURIComponent(songId)}`); }
  async recordPlay(songId: string, arrangementId?: string) { await this.req('POST', '/api/recent', { songId, arrangementId }); }
  async saveSettings(songId: string, settings: SongSettings) { await this.req('PUT', `/api/settings/${encodeURIComponent(songId)}`, settings); }
  async saveChordPreference(chordKey: string, frets: string | null) { await this.req('PUT', '/api/chord-preferences', { chordKey, frets }); }

  async createSongbook(name: string, kind: SongbookKind, description?: string) { return (await this.req<{ songbook: Songbook }>('POST', '/api/songbooks', { name, kind, description })).songbook; }
  async updateSongbook(id: string, patch: Parameters<Api['updateSongbook']>[1]) { return (await this.req<{ songbook: Songbook }>('PATCH', `/api/songbooks/${id}`, patch)).songbook; }
  async addToSongbook(id: string, songId: string, arrangementId?: string) { return (await this.req<{ songbook: Songbook }>('POST', `/api/songbooks/${id}/items`, { songId, arrangementId })).songbook; }
  async removeFromSongbook(id: string, songId: string) { return (await this.req<{ songbook: Songbook }>('DELETE', `/api/songbooks/${id}/items/${encodeURIComponent(songId)}`)).songbook; }
  async deleteSongbook(id: string) { await this.req('DELETE', `/api/songbooks/${id}`); }
  async shareSongbook(id: string, shared: boolean) { return (await this.req<{ songbook: Songbook }>('POST', `/api/songbooks/${id}/share`, { shared })).songbook; }
  sharedSongbook(token: string) { return this.req<Songbook>('GET', `/api/shared/${encodeURIComponent(token)}`); }

  createPersonalSong(p: SubmissionPayload) { return this.req<{ song: Song; arrangement: Arrangement }>('POST', '/api/my-songs', p); }
  async updatePersonalSong(songId: string, p: SubmissionPayload) { await this.req('PATCH', `/api/my-songs/${songId}`, p); }
  async deletePersonalSong(songId: string) { await this.req('DELETE', `/api/my-songs/${songId}`); }

  async submit(type: SubmissionType, payload: SubmissionPayload) { return (await this.req<{ submission: Submission }>('POST', '/api/submissions', { type, payload })).submission; }
  async mySubmissions() { return (await this.req<{ submissions: Submission[] }>('GET', '/api/submissions/mine')).submissions; }
  async requests() { return (await this.req<{ requests: Submission[] }>('GET', '/api/requests')).requests; }
  async rate(arrangementId: string, stars: number) { await this.req('POST', `/api/arrangements/${arrangementId}/rating`, { stars }); }
  async report(arrangementId: string, reason: Report['reason'], details: string) { return (await this.req<{ report: Report }>('POST', `/api/arrangements/${arrangementId}/reports`, { reason, details })).report; }

  async reviewQueue(status: SubmissionStatus = 'pending') { return (await this.req<{ submissions: Submission[] }>('GET', `/api/admin/submissions?status=${status}`)).submissions; }
  async approve(id: string, status: 'community' | 'verified', note?: string) { return (await this.req<{ submission: Submission }>('POST', `/api/admin/submissions/${id}/approve`, { status, note })).submission; }
  async reject(id: string, note: string) { return (await this.req<{ submission: Submission }>('POST', `/api/admin/submissions/${id}/reject`, { note })).submission; }
  async setArrangementStatus(id: string, status: ArrangementStatus) { await this.req('PATCH', `/api/admin/arrangements/${id}`, { status }); }
  async openReports() { return (await this.req<{ reports: Report[] }>('GET', '/api/admin/reports')).reports; }
  async resolveReport(id: string) { await this.req('POST', `/api/admin/reports/${id}/resolve`); }
}
