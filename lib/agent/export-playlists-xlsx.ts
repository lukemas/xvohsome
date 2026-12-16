import ExcelJS from "exceljs";
import {
  listCuratorContacts,
  listCurators,
  listOutreachMessages,
  listPlaylistMatches,
  listPlaylists,
} from "./phase3";

/** Build an XLSX workbook from real workspace research rows. Never invents contacts. */
export async function buildPlaylistDatabaseWorkbook(workspaceId: string, releaseId?: string) {
  const [playlists, matches, curators, contacts, outreach] = await Promise.all([
    listPlaylists(workspaceId),
    listPlaylistMatches(workspaceId, releaseId ? { releaseId } : undefined),
    listCurators(workspaceId),
    listCuratorContacts(workspaceId),
    listOutreachMessages(workspaceId),
  ]);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "xvohsome Marketing Agent";
  workbook.created = new Date();

  const playlistsSheet = workbook.addWorksheet("Playlists");
  playlistsSheet.columns = [
    { header: "Playlist Name", key: "name", width: 32 },
    { header: "Spotify URL", key: "spotifyUrl", width: 40 },
    { header: "Owner", key: "owner", width: 20 },
    { header: "Followers", key: "followers", width: 12 },
    { header: "Tracks", key: "tracks", width: 10 },
    { header: "Genres", key: "genres", width: 28 },
    { header: "Discovery Source", key: "source", width: 24 },
    { header: "Description", key: "description", width: 48 },
  ];
  for (const playlist of playlists) {
    playlistsSheet.addRow({
      name: playlist.name,
      spotifyUrl: playlist.spotifyUrl,
      owner: playlist.ownerUsername,
      followers: playlist.followers,
      tracks: playlist.trackCount,
      genres: playlist.genres.join(", "),
      source: playlist.discoverySource,
      description: playlist.description,
    });
  }

  const matchesSheet = workbook.addWorksheet("Matches");
  matchesSheet.columns = [
    { header: "Release", key: "release", width: 28 },
    { header: "Playlist Name", key: "playlist", width: 32 },
    { header: "Score", key: "score", width: 10 },
    { header: "Manual Adj", key: "adj", width: 12 },
    { header: "Effective Score", key: "effective", width: 14 },
    { header: "Notes", key: "notes", width: 36 },
  ];
  for (const match of matches) {
    matchesSheet.addRow({
      release: match.releaseTitle,
      playlist: match.playlistName,
      score: match.score,
      adj: match.manualAdjustment,
      effective: match.effectiveScore,
      notes: match.notes,
    });
  }

  const curatorsSheet = workbook.addWorksheet("Curators");
  curatorsSheet.columns = [
    { header: "Curator Name", key: "name", width: 28 },
    { header: "Spotify Username", key: "username", width: 22 },
    { header: "Profile URL", key: "profile", width: 36 },
    { header: "Website", key: "website", width: 28 },
    { header: "Instagram", key: "instagram", width: 22 },
    { header: "Country", key: "country", width: 14 },
    { header: "Specialization", key: "spec", width: 24 },
  ];
  for (const curator of curators) {
    curatorsSheet.addRow({
      name: curator.name,
      username: curator.spotifyUsername,
      profile: curator.profileUrl,
      website: curator.website,
      instagram: curator.instagram,
      country: curator.country,
      spec: curator.specialization,
    });
  }

  const contactsSheet = workbook.addWorksheet("Contacts");
  contactsSheet.columns = [
    { header: "Curator Name", key: "curator", width: 28 },
    { header: "Contact Type", key: "type", width: 14 },
    { header: "Value", key: "value", width: 32 },
    { header: "Source URL", key: "sourceUrl", width: 40 },
    { header: "Discovery Method", key: "method", width: 28 },
    { header: "Verification Status", key: "status", width: 18 },
  ];
  for (const contact of contacts) {
    contactsSheet.addRow({
      curator: contact.curatorName,
      type: contact.contactType,
      value: contact.value,
      sourceUrl: contact.sourceUrl,
      method: contact.discoveryMethod,
      status: contact.verificationStatus,
    });
  }

  const outreachSheet = workbook.addWorksheet("Outreach History");
  outreachSheet.columns = [
    { header: "Playlist", key: "playlist", width: 28 },
    { header: "Curator", key: "curator", width: 24 },
    { header: "Contact", key: "contact", width: 28 },
    { header: "Status", key: "status", width: 18 },
    { header: "Subject", key: "subject", width: 28 },
    { header: "Last Contact", key: "last", width: 22 },
  ];
  for (const message of outreach) {
    outreachSheet.addRow({
      playlist: message.playlistName || "",
      curator: message.curatorName || "",
      contact: message.contactValue || "",
      status: message.status,
      subject: message.subject,
      last: message.lastContactAt || "",
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
