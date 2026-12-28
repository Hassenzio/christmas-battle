import { ConvexReactClient } from 'convex/react';
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';

const convexUrl = (import.meta.env.VITE_CONVEX_URL as string | undefined)?.trim() ?? '';

export const isBackendConfigured = convexUrl.startsWith('http');

export const convexReactClient: ConvexReactClient | null = isBackendConfigured
  ? new ConvexReactClient(convexUrl)
  : null;

export const convexHttpClient: ConvexHttpClient | null = isBackendConfigured
  ? new ConvexHttpClient(convexUrl)
  : null;

// Typed function references (no dependency on _generated/api before deploy!)
export const fnRef = {
  serverTime: makeFunctionReference<'query'>('game:serverTime'),
  lookupGameByCode: makeFunctionReference<'query'>('game:lookupGameByCode'),
  getSnapshot: makeFunctionReference<'query'>('game:getSnapshot'),
  createGame: makeFunctionReference<'mutation'>('game:createGame'),
  masterLogin: makeFunctionReference<'mutation'>('game:masterLogin'),
  joinGame: makeFunctionReference<'mutation'>('game:joinGame'),
  reclaimSlot: makeFunctionReference<'mutation'>('game:reclaimSlot'),
  heartbeat: makeFunctionReference<'mutation'>('game:heartbeat'),
  masterResetSlot: makeFunctionReference<'mutation'>('game:masterResetSlot'),
  masterStart: makeFunctionReference<'mutation'>('game:masterStart'),
  masterStartOpening: makeFunctionReference<'mutation'>('game:masterStartOpening'),
  masterLaunchOpening: makeFunctionReference<'mutation'>('game:masterLaunchOpening'),
  submitOpening: makeFunctionReference<'mutation'>('game:submitOpening'),
  masterCloseOpening: makeFunctionReference<'mutation'>('game:masterCloseOpening'),
  masterFinishOpening: makeFunctionReference<'mutation'>('game:masterFinishOpening'),
  masterSetRoundTime: makeFunctionReference<'mutation'>('game:masterSetRoundTime'),
  masterSetGrStepPct: makeFunctionReference<'mutation'>('game:masterSetGrStepPct'),
  masterPrepare: makeFunctionReference<'mutation'>('game:masterPrepare'),
  toggleRoundPoolTopic: makeFunctionReference<'mutation'>('game:toggleRoundPoolTopic'),
  confirmRoundTopicPool: makeFunctionReference<'mutation'>('game:confirmRoundTopicPool'),
  masterResolveTopicPool: makeFunctionReference<'mutation'>('game:masterResolveTopicPool'),
  chooseTopic: makeFunctionReference<'mutation'>('game:chooseTopic'),
  masterResolveTopic: makeFunctionReference<'mutation'>('game:masterResolveTopic'),
  chooseLevel: makeFunctionReference<'mutation'>('game:chooseLevel'),
  masterGo: makeFunctionReference<'mutation'>('game:masterGo'),
  masterStartMinigame: makeFunctionReference<'mutation'>('game:masterStartMinigame'),
  submitAnswer: makeFunctionReference<'mutation'>('game:submitAnswer'),
  submitMinigame: makeFunctionReference<'mutation'>('game:submitMinigame'),
  masterClose: makeFunctionReference<'mutation'>('game:masterClose'),
  masterRedoQuestion: makeFunctionReference<'mutation'>('game:masterRedoQuestion'),
  masterFinishRound: makeFunctionReference<'mutation'>('game:masterFinishRound'),
  masterSetRevealOrder: makeFunctionReference<'mutation'>('game:masterSetRevealOrder'),
  masterRevealNext: makeFunctionReference<'mutation'>('game:masterRevealNext'),
  masterShowOverall: makeFunctionReference<'mutation'>('game:masterShowOverall'),
  masterCloseOverall: makeFunctionReference<'mutation'>('game:masterCloseOverall'),
  masterSetManaThreshold: makeFunctionReference<'mutation'>('game:masterSetManaThreshold'),
  masterSetGiftReverseThreshold: makeFunctionReference<'mutation'>('game:masterSetGiftReverseThreshold'),
  masterSetGiftReverseThresholds: makeFunctionReference<'mutation'>('game:masterSetGiftReverseThresholds'),
  launchGiftReverse: makeFunctionReference<'mutation'>('game:launchGiftReverse'),
  confirmGiftReverseTargets: makeFunctionReference<'mutation'>('game:confirmGiftReverseTargets'),
  masterResumeGiftReverse: makeFunctionReference<'mutation'>('game:masterResumeGiftReverse'),
  masterOpenMana: makeFunctionReference<'mutation'>('game:masterOpenMana'),
  usePower: makeFunctionReference<'mutation'>('game:usePower'),
  finishPowerAnimation: makeFunctionReference<'mutation'>('game:finishPowerAnimation'),
  masterCloseMana: makeFunctionReference<'mutation'>('game:masterCloseMana'),
  masterPlayNextPower: makeFunctionReference<'mutation'>('game:masterPlayNextPower'),
  masterCloseShot: makeFunctionReference<'mutation'>('game:masterCloseShot'),
  masterPowerDone: makeFunctionReference<'mutation'>('game:masterPowerDone'),
  masterNext: makeFunctionReference<'mutation'>('game:masterNext'),
  masterAdjust: makeFunctionReference<'mutation'>('game:masterAdjust'),
  masterTogglePause: makeFunctionReference<'mutation'>('game:masterTogglePause'),
  masterResetGame: makeFunctionReference<'mutation'>('game:masterResetGame'),
  masterEndGame: makeFunctionReference<'mutation'>('game:masterEndGame'),
  masterExport: makeFunctionReference<'mutation'>('game:masterExport'),
  // v6.0 Custom Mode, Milestones & Guanto di Sfida
  generateCustomUploadUrl: makeFunctionReference<'mutation'>('game:generateCustomUploadUrl'),
  masterCreateCustomCharacter: makeFunctionReference<'mutation'>('game:masterCreateCustomCharacter'),
  masterDeleteCustomCharacter: makeFunctionReference<'mutation'>('game:masterDeleteCustomCharacter'),
  masterConfigureCustomMode: makeFunctionReference<'mutation'>('game:masterConfigureCustomMode'),
  masterSetMilestones: makeFunctionReference<'mutation'>('game:masterSetMilestones'),
  masterSetGauntletDuration: makeFunctionReference<'mutation'>('game:masterSetGauntletDuration'),
  gauntletSelectRivals: makeFunctionReference<'mutation'>('game:gauntletSelectRivals'),
  gauntletSelectMinigame: makeFunctionReference<'mutation'>('game:gauntletSelectMinigame'),
  masterStartGauntlet: makeFunctionReference<'mutation'>('game:masterStartGauntlet'),
  gauntletSyncScore: makeFunctionReference<'mutation'>('game:gauntletSyncScore'),
  gauntletTabooAction: makeFunctionReference<'mutation'>('game:gauntletTabooAction'),
  masterFinishGauntlet: makeFunctionReference<'mutation'>('game:masterFinishGauntlet'),
  masterCloseGauntlet: makeFunctionReference<'mutation'>('game:masterCloseGauntlet'),
};
