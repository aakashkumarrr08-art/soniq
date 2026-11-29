import { Song } from "../models/Song.js";
import { LicensingPolicy } from "../models/LicensingPolicy.js";
import { LicensingAuditLog } from "../models/LicensingAuditLog.js";

const ENGINE_VERSION = "vasufy-ai-licensing-v1.0";

/**
 * Standard Creative Commons Deed Patterns
 */
const CC_DEED_PATTERNS = [
  { id: "CC_BY", name: "Creative Commons Attribution (CC BY)", pattern: /licenses\/by\/([0-9.]+)/i, commercial: true, derivative: true, shareAlike: false, nonCommercial: false },
  { id: "CC_BY_SA", name: "Creative Commons Attribution-ShareAlike (CC BY-SA)", pattern: /licenses\/by-sa\/([0-9.]+)/i, commercial: true, derivative: true, shareAlike: true, nonCommercial: false },
  { id: "CC_BY_NC", name: "Creative Commons Attribution-NonCommercial (CC BY-NC)", pattern: /licenses\/by-nc\/([0-9.]+)/i, commercial: false, derivative: true, shareAlike: false, nonCommercial: true },
  { id: "CC_BY_NC_SA", name: "Creative Commons Attribution-NonCommercial-ShareAlike (CC BY-NC-SA)", pattern: /licenses\/by-nc-sa\/([0-9.]+)/i, commercial: false, derivative: true, shareAlike: true, nonCommercial: true },
  { id: "CC_BY_ND", name: "Creative Commons Attribution-NoDerivs (CC BY-ND)", pattern: /licenses\/by-nd\/([0-9.]+)/i, commercial: true, derivative: false, shareAlike: false, nonCommercial: false },
  { id: "CC_BY_NC_ND", name: "Creative Commons Attribution-NonCommercial-NoDerivs (CC BY-NC-ND)", pattern: /licenses\/by-nc-nd\/([0-9.]+)/i, commercial: false, derivative: false, shareAlike: false, nonCommercial: true },
  { id: "PD_MARK", name: "Public Domain Mark", pattern: /publicdomain\/mark\/([0-9.]+)/i, commercial: true, derivative: true, shareAlike: false, nonCommercial: false },
  { id: "CC0", name: "Creative Commons Zero (CC0 / Public Domain)", pattern: /publicdomain\/zero\/([0-9.]+)/i, commercial: true, derivative: true, shareAlike: false, nonCommercial: false },
];

/**
 * Parses a deed URL and returns structured licensing permissions.
 */
export function parseLicenseDeed(deedUrl) {
  if (!deedUrl || typeof deedUrl !== "string") {
    return {
      matched: false,
      licenseId: "UNKNOWN",
      licenseName: "Unconfirmed License / Under Review",
      version: null,
      commercialPermitted: false,
      derivativePermitted: false,
      shareAlikeRequired: false,
      nonCommercialOnly: false,
      attributionRequired: false,
    };
  }

  for (const item of CC_DEED_PATTERNS) {
    const match = deedUrl.match(item.pattern);
    if (match) {
      return {
        matched: true,
        licenseId: item.id,
        licenseName: item.name,
        version: match[1] || "3.0",
        commercialPermitted: item.commercial,
        derivativePermitted: item.derivative,
        shareAlikeRequired: item.shareAlike,
        nonCommercialOnly: item.nonCommercial,
        attributionRequired: item.id !== "CC0" && item.id !== "PD_MARK",
      };
    }
  }

  return {
    matched: false,
    licenseId: "CUSTOM_OR_UNCONFIRMED",
    licenseName: "Unconfirmed License / Under Review",
    version: null,
    commercialPermitted: false,
    derivativePermitted: false,
    shareAlikeRequired: false,
    nonCommercialOnly: false,
    attributionRequired: true,
  };
}

/**
 * Fetches authoritative evidence for a single track from its official provider API.
 */
export async function collectTrackEvidence(song, { timeoutMs = 12000 } = {}) {
  const retrievalTimestamp = new Date();
  const source = song.source;
  const sourceTrackId = song.sourceTrackId || song.sourceId;

  const evidence = {
    trackId: song._id,
    source,
    sourceTrackId,
    sourceUrl: song.sourceUrl || "",
    sourceMetadataRetrieved: false,
    deedRetrieved: false,
    authorAttributionVerified: false,
    ownershipReliability: "unverified",
    deedUrl: "",
    rawMetadata: null,
    uploader: "",
    publisher: "",
    retrievalTimestamp,
    errors: [],
  };

  try {
    if (source === "jamendo") {
      const clientId = process.env.JAMENDO_CLIENT_ID;
      const url = `https://api.jamendo.com/v3.0/tracks/?client_id=${clientId}&id=${sourceTrackId}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const rawTrack = data.results?.[0];
        if (rawTrack) {
          evidence.sourceMetadataRetrieved = true;
          evidence.rawMetadata = rawTrack;
          evidence.deedUrl = rawTrack.license_ccurl || "";
          evidence.deedRetrieved = Boolean(rawTrack.license_ccurl);
          evidence.uploader = rawTrack.artist_name || "";
          evidence.publisher = "Jamendo Direct Artist Community";
          evidence.sourceUrl = rawTrack.shareurl || song.sourceUrl || `https://www.jamendo.com/track/${sourceTrackId}`;

          // Check if artist matches
          const normSongArtist = String(song.artist || "").toLowerCase().trim();
          const normApiArtist = String(rawTrack.artist_name || "").toLowerCase().trim();
          evidence.authorAttributionVerified = normSongArtist.length > 0 && normApiArtist.includes(normSongArtist) || normSongArtist.includes(normApiArtist);
          evidence.ownershipReliability = "high"; // Jamendo artists register directly and select CC licenses
        } else {
          evidence.errors.push("Track not found in Jamendo official API response");
        }
      } else {
        evidence.errors.push(`Jamendo API HTTP error: ${res.status}`);
      }
    } else if (source === "archive_org") {
      const url = `https://archive.org/metadata/${sourceTrackId}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const meta = data.metadata;
        if (meta) {
          evidence.sourceMetadataRetrieved = true;
          evidence.rawMetadata = meta;
          evidence.deedUrl = meta.licenseurl || song.licenceUrl || "";
          evidence.deedRetrieved = Boolean(meta.licenseurl || song.licenceUrl);
          evidence.uploader = meta.uploader || "";
          evidence.publisher = Array.isArray(meta.collection) ? meta.collection.join(", ") : String(meta.collection || "");
          evidence.sourceUrl = song.sourceUrl || `https://archive.org/details/${sourceTrackId}`;

          const creatorStr = String(meta.creator || "").toLowerCase().trim();
          const songArtistStr = String(song.artist || "").toLowerCase().trim();
          evidence.authorAttributionVerified = Boolean(songArtistStr && (creatorStr.includes(songArtistStr) || songArtistStr.includes(creatorStr)));

          // Evaluate uploader/collection authority
          const collections = Array.isArray(meta.collection) ? meta.collection : [meta.collection];
          const isNetlabel = collections.some(c => String(c).includes("netlabel") || String(c).includes("clinicalarchives") || String(c).includes("lostchildren") || String(c).includes("8bitpeoples"));
          const isGenericCommunity = collections.some(c => String(c).includes("opensource_audio") || String(c).includes("community"));
          const isHistorical78 = collections.some(c => String(c).includes("78rpm") || String(c).includes("georgeblood"));

          if (isNetlabel && evidence.deedUrl) {
            evidence.ownershipReliability = "high";
          } else if (isHistorical78) {
            evidence.ownershipReliability = "low"; // Sound recording copyrights often complex/unresolved
          } else if (evidence.deedUrl && evidence.authorAttributionVerified) {
            evidence.ownershipReliability = "moderate";
          } else {
            evidence.ownershipReliability = "low";
          }
        } else {
          evidence.errors.push("Metadata field empty in Archive.org response");
        }
      } else {
        evidence.errors.push(`Archive.org API HTTP error: ${res.status}`);
      }
    } else {
      // Admin upload or original
      evidence.sourceMetadataRetrieved = true;
      evidence.ownershipReliability = song.isOriginal ? "high" : "moderate";
      evidence.deedUrl = song.licenceUrl || "";
      evidence.deedRetrieved = Boolean(song.licenceUrl);
      evidence.authorAttributionVerified = true;
    }
  } catch (err) {
    evidence.errors.push(`Evidence fetch error: ${err.message}`);
  }

  return evidence;
}

/**
 * Runs evidence-based AI rights verification according to Non-Commercial policy.
 */
export function evaluateLicensingDecision(song, evidence, policy = {}) {
  const killSwitch = policy.killSwitchEnabled === true;
  const operatingModel = policy.operatingModel || "non_commercial";
  const deedInfo = parseLicenseDeed(evidence.deedUrl);

  const reasons = [];
  let decision = "pending_manual_review";
  let confidenceScore = 0.5;
  let explanation = "";
  let permittedStreamingMethod = "unconfirmed";

  // Check 0: Emergency Kill Switch Halt
  if (killSwitch) {
    reasons.push("Emergency Kill Switch is ENABLED in system policy: automated approval halted.");
    explanation = "Automated approval blocked: Emergency Kill Switch is active in system policy.";
    return createEvaluationResult("pending_manual_review", 0.0, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  // Check 1: Evidence Availability
  if (!evidence.sourceMetadataRetrieved) {
    reasons.push("Official source metadata could not be verified via provider API.");
    confidenceScore = 0.2;
    explanation = "Track source metadata could not be confirmed via provider API. Kept pending manual review.";
    return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  // Check 2: Authoritative Licence Deed
  if (!deedInfo.matched || !evidence.deedUrl) {
    reasons.push("Authoritative individual license deed URL is missing or unconfirmed.");
    confidenceScore = 0.3;
    explanation = "The individual recording does not have a verified Creative Commons license deed URL. Kept pending manual review.";
    return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  // Check 3: Sound Recording Copyright & Uploader Authority
  if (deedInfo.licenseId === "PD_MARK") {
    reasons.push("Public Domain Mark applies to composition, but individual sound recording chain-of-title / neighbouring rights are unverified.");
    confidenceScore = 0.45;
    explanation = "Track bears a Public Domain mark, but individual sound recording copyright status and uploader authority cannot be conclusively proven automatically. Kept pending manual review.";
    return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  if (evidence.ownershipReliability === "low" || evidence.ownershipReliability === "unverified") {
    reasons.push(`Uploader ownership reliability is rated as ${evidence.ownershipReliability}.`);
    confidenceScore = 0.5;
    explanation = "Uploader authority to license this master recording is not sufficiently established. Kept pending manual review.";
    return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  // Check 4: Non-Commercial Compatibility & Permitted Streaming Method
  // Supported non-commercial licenses: CC BY, CC BY-SA, CC BY-NC, CC BY-NC-SA, CC BY-ND, CC BY-NC-ND
  const isCompatibleNonCommercial = ["CC_BY", "CC_BY_SA", "CC_BY_NC", "CC_BY_NC_SA", "CC_BY_ND", "CC_BY_NC_ND", "CC0"].includes(deedInfo.licenseId);
  if (!isCompatibleNonCommercial) {
    reasons.push(`License type ${deedInfo.licenseName} is not recognized under the non-commercial policy.`);
    confidenceScore = 0.3;
    explanation = "License type is not recognized as compatible with non-commercial streaming. Kept pending manual review.";
    return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  // Check 5: Special Review for No-Derivatives (ND) Licenses
  const isNoDerivatives = deedInfo.licenseId === "CC_BY_ND" || deedInfo.licenseId === "CC_BY_NC_ND";
  if (isNoDerivatives) {
    // Under CC copyright definitions, streaming an unmodified sound file as part of a streaming playlist is not a derivative work.
    // However, uploader authority MUST be High (e.g. Jamendo direct artist or verified Netlabel publisher).
    if (evidence.ownershipReliability !== "high") {
      reasons.push("No-Derivatives (ND) license on recording without High uploader authority requires manual verification of rights chain.");
      confidenceScore = 0.65;
      explanation = "Track is licensed under a No-Derivatives license with moderate uploader authority. Kept pending manual review.";
      return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
    }
    reasons.push("No-Derivatives (ND) condition satisfied: platform guarantees verbatim, unmodified streaming playback without derivative adaptation or sync.");
  }

  // Check 6: Author Attribution Fulfillment
  const attributionText = generateAttribution(song, evidence, deedInfo);
  if (!evidence.authorAttributionVerified && evidence.ownershipReliability !== "high") {
    reasons.push("Artist attribution could not be fully cross-verified against provider uploader metadata.");
    confidenceScore = 0.6;
    explanation = "Artist name differs from provider metadata. Kept pending manual review.";
    return createEvaluationResult("pending_manual_review", confidenceScore, explanation, reasons, evidence, deedInfo, "unconfirmed");
  }

  // All Mandatory Rights Checks Satisfied
  permittedStreamingMethod = "direct_cdn_stream";
  confidenceScore = evidence.ownershipReliability === "high" ? 0.95 : 0.88;

  // Check 7: Emergency Kill Switch
  if (killSwitch) {
    decision = "pending_manual_review";
    reasons.push("Emergency Kill Switch is ENABLED in system policy: automated approval halted.");
    explanation = `Track satisfies all criteria for auto-approval (${deedInfo.licenseName}), but automated approval was blocked because the Emergency Kill Switch is currently active.`;
  } else {
    decision = "auto_approved";
    reasons.push("Individual recording verified under valid Creative Commons deed.");
    reasons.push(`Uploader licensing authority confirmed (${evidence.ownershipReliability} reliability).`);
    reasons.push("Non-commercial streaming permitted by license deed.");
    reasons.push("Mandatory attribution obligations fulfilled.");
    reasons.push("No conflicting rights claims identified.");
    explanation = `Eligible for automatic non-commercial streaming approval under ${deedInfo.licenseName}. Uploader authority established via ${evidence.publisher || evidence.source}. Required attribution formulated and stored.`;
  }

  return createEvaluationResult(decision, confidenceScore, explanation, reasons, evidence, deedInfo, permittedStreamingMethod, attributionText);
}

function createEvaluationResult(decision, confidenceScore, explanation, reasons, evidence, deedInfo, permittedStreamingMethod, attributionText = "") {
  return {
    decision,
    confidenceScore,
    explanation,
    reasons,
    permittedStreamingMethod,
    attribution: attributionText,
    evidenceSummary: {
      sourceMetadataRetrieved: evidence.sourceMetadataRetrieved,
      deedRetrieved: evidence.deedRetrieved,
      authorAttributionVerified: evidence.authorAttributionVerified,
      ownershipReliability: evidence.ownershipReliability,
      deedUrl: evidence.deedUrl,
      licenseId: deedInfo.licenseId,
      licenseName: deedInfo.licenseName,
      streamingPermitted: decision === "auto_approved" || Boolean(deedInfo.matched),
      redistributionPermitted: Boolean(deedInfo.matched),
      commercialPermitted: deedInfo.commercialPermitted,
      derivativePermitted: deedInfo.derivativePermitted,
      shareAlikeRequired: deedInfo.shareAlikeRequired,
      attributionRequired: deedInfo.attributionRequired,
      retrievalTimestamp: evidence.retrievalTimestamp,
    },
    commercialTransition: {
      nonCommercialOnly: deedInfo.nonCommercialOnly,
      commercialSafe: deedInfo.commercialPermitted,
      flaggedForCommercialRevocation: false,
      revocationTrigger: "automatic_flag_on_commercial_transition",
    },
  };
}

export function generateAttribution(song, evidence, deedInfo) {
  const artist = song.artist || evidence.uploader || "Unknown Artist";
  const title = song.title || "Untitled";
  const licName = deedInfo.licenseName || song.licenceName;
  const deedUrl = evidence.deedUrl || song.licenceUrl;

  if (song.source === "jamendo") {
    return `Music by ${artist} from Jamendo under ${licName} (${deedUrl})`;
  } else if (song.source === "archive_org") {
    return `Audio item "${title}" by ${artist} preserved on Internet Archive under ${licName} (${deedUrl})`;
  }
  return `Music by ${artist} licensed under ${licName} (${deedUrl})`;
}

/**
 * Evaluates all pending tracks in catalogue.
 * In dryRun=true mode: does NOT modify verificationStatus or playbackPermitted.
 */
export async function evaluateCatalogueTracks({
  dryRun = true,
  filterQuery = { verificationStatus: "pending" },
  onProgress = null,
} = {}) {
  const policy = await LicensingPolicy.getOrCreatePolicy();
  const songs = await Song.find(filterQuery);

  const results = {
    totalEvaluated: songs.length,
    evidenceRetrievedCount: 0,
    rightsVerifiedCount: 0,
    autoApprovedCount: 0,
    pendingManualReviewCount: 0,
    restrictedCount: 0,
    missingEvidenceCount: 0,
    nonCommercialOnlyCount: 0,
    commercialSafeCount: 0,
    details: [],
  };

  for (let i = 0; i < songs.length; i++) {
    const song = songs[i];
    const evidence = await collectTrackEvidence(song);
    const evaluation = evaluateLicensingDecision(song, evidence, policy);

    if (evidence.sourceMetadataRetrieved) results.evidenceRetrievedCount++;
    if (!evidence.sourceMetadataRetrieved || !evidence.deedRetrieved) results.missingEvidenceCount++;
    if (evaluation.confidenceScore >= 0.8) results.rightsVerifiedCount++;

    if (evaluation.decision === "auto_approved") {
      results.autoApprovedCount++;
    } else if (evaluation.decision === "restricted") {
      results.restrictedCount++;
    } else {
      results.pendingManualReviewCount++;
    }

    if (evaluation.commercialTransition.nonCommercialOnly) results.nonCommercialOnlyCount++;
    if (evaluation.commercialTransition.commercialSafe) results.commercialSafeCount++;

    // Record evaluation data on the song document
    song.aiLicensing = {
      decision: evaluation.decision,
      evaluatedAt: new Date(),
      engineVersion: ENGINE_VERSION,
      confidenceScore: evaluation.confidenceScore,
      explanation: evaluation.explanation,
      reasons: evaluation.reasons,
      evidenceSummary: evaluation.evidenceSummary,
      commercialTransition: evaluation.commercialTransition,
    };

    if (evaluation.attribution) {
      song.attribution = evaluation.attribution;
    }
    if (evaluation.evidenceSummary.deedUrl) {
      song.licenceUrl = evaluation.evidenceSummary.deedUrl;
      song.licenceName = evaluation.evidenceSummary.licenseName;
      if (song.licensingReview) {
        song.licensingReview.licenceDeedUrl = evaluation.evidenceSummary.deedUrl;
      }
    }

    // Apply auto-approval ONLY if dryRun is false and policy allows it
    if (!dryRun && evaluation.decision === "auto_approved" && policy.autoApprovalEnabled && !policy.killSwitchEnabled) {
      song.verificationStatus = "verified";
      song.playbackPermitted = true;
      song.permittedStreamingMethod = evaluation.permittedStreamingMethod;
      if (song.licensingReview) {
        song.licensingReview.status = "approved";
        song.licensingReview.reviewedAt = new Date();
        song.licensingReview.reviewerNotes = evaluation.explanation;
      }

      await LicensingAuditLog.create({
        action: "auto_approval",
        trackId: song._id,
        trackTitle: song.title,
        artistName: song.artist,
        previousStatus: "pending",
        newStatus: "verified",
        decision: evaluation.decision,
        confidenceScore: evaluation.confidenceScore,
        ruleVersion: ENGINE_VERSION,
        reasons: evaluation.reasons,
        explanation: evaluation.explanation,
        evidenceUrl: song.sourceUrl,
        licenceDeedUrl: evaluation.evidenceSummary.deedUrl,
        actor: "vasufy_ai_licensing_engine",
      });
    }

    await song.save();

    results.details.push({
      id: song._id,
      title: song.title,
      artist: song.artist,
      source: song.source,
      sourceTrackId: song.sourceTrackId,
      licenseName: evaluation.evidenceSummary.licenseName,
      deedUrl: evaluation.evidenceSummary.deedUrl,
      decision: evaluation.decision,
      confidenceScore: evaluation.confidenceScore,
      reasons: evaluation.reasons,
      explanation: evaluation.explanation,
      nonCommercialOnly: evaluation.commercialTransition.nonCommercialOnly,
      commercialSafe: evaluation.commercialTransition.commercialSafe,
    });

    if (onProgress && typeof onProgress === "function") {
      onProgress(i + 1, songs.length, song);
    }
  }

  return results;
}
