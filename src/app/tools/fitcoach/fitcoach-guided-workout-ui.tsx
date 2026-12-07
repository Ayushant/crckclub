'use client';
import { Dumbbell, Clock, Target } from 'lucide-react';
import './fitcoach-guided-workout.css';

export function GuidedWorkoutStats({ exercise, total, elapsed, title }: { exercise: number; total: number; elapsed: string; title: string }) {
  const focus = /cricket/i.test(title) ? 'Movement & cricket skills' : title;
  return <div className="fcg-stats" aria-label="Workout details">
    <div className="fcg-stat fcg-stat-exercise"><span className="fcg-stat-icon"><Dumbbell aria-hidden="true" size={25}/></span><span><small>Exercise</small><strong>{exercise} of {total}</strong></span></div>
    <div className="fcg-stat fcg-stat-time"><span className="fcg-stat-icon"><Clock aria-hidden="true" size={25}/></span><span><small>Time spent</small><strong className="fcg-time">{elapsed}</strong></span></div>
    <div className="fcg-stat fcg-stat-focus"><span className="fcg-stat-icon"><Target aria-hidden="true" size={25}/></span><span><small>What you are working on</small><strong>{focus}</strong></span></div>
  </div>;
}
