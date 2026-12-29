import React from 'react';
import { Composition } from 'remotion';
import { A } from './A';
import { B } from './B';
import { C } from './C';
import { totalFrames, Voice } from './common';

// Each style twice: once per voice the owner liked (am_puck, am_fenrir).
const V: Voice[] = ['am_liam', 'am_puck', 'am_fenrir']; // owner picked am_liam (2026-12-12)
const S = { A, B, C } as const;
export const Root: React.FC = () => (
  <>
    {(Object.keys(S) as (keyof typeof S)[]).flatMap((s) => V.map((v) => (
      <Composition key={s + v} id={`${s}-${v.replace('am_', '')}`} component={S[s]} durationInFrames={totalFrames(v)} fps={30} width={1080} height={1920} defaultProps={{ voice: v }} />
    )))}
  </>
);
