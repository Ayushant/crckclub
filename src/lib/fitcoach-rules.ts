import { z } from 'zod';

export const ageGroup = z.enum(['under5', '5-12', '13-17', '18-64', '65+']);
export const assessment = z.object({
  ageGroup,
  goal: z.enum(['general', 'strength', 'stamina', 'cricket', 'mobility']),
  experience: z.enum(['beginner', 'intermediate', 'advanced']),
  sport: z.enum(['cricket', 'other', 'none']),
  location: z.enum(['home', 'gym', 'outdoors']),
  equipment: z.array(z.enum(['none', 'dumbbells', 'bands', 'gym', 'mat'])).min(1).max(5),
  minutes: z.number().int().refine(n => [10, 15, 20, 30, 45, 60].includes(n)),
  days: z.number().int().min(2).max(6),
  safety: z.enum(['none', 'concern', 'unsure']),
}).strict().refine(p => new Set(p.equipment).size === p.equipment.length && (!p.equipment.includes('none') || p.equipment.length === 1), 'Choose either no equipment or the equipment you have.');

// A published entry is an entire reviewed programme, including exercise order,
// recovery, supervision and ALL difficulty alternatives. The engine never invents
// medical clearance, age suitability, exercise doses or numerical progression.
const exercise = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,80}$/), name: z.string().min(3).max(100),
  phase: z.enum(['warmup', 'main', 'cooldown']),
  instructions: z.array(z.string().min(5).max(500)).min(1).max(12),
  dosage: z.string().min(3).max(200), minSeconds: z.number().int().min(1).max(1800),
  restSeconds: z.number().int().min(0).max(600),
  minRestSeconds: z.number().int().min(0).max(600),
  alternative: z.string().min(5).max(300).optional(),
  catalogueId:z.string().regex(/^[a-z0-9-]{3,80}$/).optional(),
  catalogueVersion:z.string().min(1).max(60).optional(),
  setup:z.string().max(100).optional(),equipment:z.array(z.string().max(40)).max(5).optional(),
  supervision:z.string().max(80).optional(),pattern:z.string().max(80).optional(),
  // No unlicensed video URLs accepted. Text instructions are the approved fallback.
}).strict().refine(e => e.minRestSeconds <= e.restSeconds, 'Minimum recovery exceeds recovery duration.');
export const reviewedWorkout = z.object({
  title: z.string().min(4).max(120), minutes: z.number().int().min(1).max(60),
  exercises: z.array(exercise).min(3).max(24),
  setupRequirements:z.array(z.string().min(1).max(150)).max(16).optional(),
}).strict().superRefine((w, ctx) => {
  const phases = w.exercises.map(e => e.phase);
  if (phases[0] !== 'warmup' || phases.at(-1) !== 'cooldown' || !phases.includes('main')) ctx.addIssue({ code: 'custom', message: 'Include reviewed warm-up, main activity and cool-down in order.' });
  if (phases.some((p, i) => i > 0 && ['warmup','main','cooldown'].indexOf(p) < ['warmup','main','cooldown'].indexOf(phases[i-1]))) ctx.addIssue({code:'custom',message:'Exercise phases must be in order.'});
  if (new Set(w.exercises.map(e => e.id)).size !== w.exercises.length) ctx.addIssue({ code: 'custom', message: 'Exercise identifiers must be unique within a workout.' });
  const seconds = w.exercises.reduce((sum, e) => sum + e.minSeconds + e.restSeconds, 0);
  if (seconds > w.minutes * 60 || seconds < w.minutes * 30) ctx.addIssue({ code: 'custom', message: 'Workout duration must match its reviewed exercise and recovery durations.' });
});
export const libraryEntry = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,80}$/), version: z.number().int().positive(), age_group: ageGroup,
  goal: z.enum(['general','strength','stamina','cricket','mobility']), experience: z.enum(['beginner','intermediate','advanced']),
  sports: z.array(z.enum(['cricket','other','none'])).min(1).max(3),
  locations: z.array(z.enum(['home','gym','outdoors'])).min(1).max(3),
  equipment: z.array(z.enum(['dumbbells','bands','gym','mat'])).max(4),
  minutes: z.number().int().min(1).max(60), days: z.number().int().min(2).max(6),
  title: z.string().min(4).max(120), explanation: z.string().min(20).max(1200),
  program: z.object({
    minimumRecoveryDays: z.number().int().min(1).max(7),
    supervision: z.enum(['caregiver-guided-play','guardian-supervised','self-directed']),
    safetyInstructions: z.array(z.string().min(8).max(500)).min(1).max(10),
    weeks: z.array(z.object({title:z.string().min(4).max(120),workouts:z.array(z.object({
      offset:z.number().int().min(0).max(6),variants:z.array(reviewedWorkout).min(1).max(3),
    }).strict()).min(2).max(6)}).strict()).min(1).max(12),
  }).strict(),
}).strict().superRefine((p, ctx) => {
  const youth = ['under5','5-12','13-17'].includes(p.age_group);
  if (youth && p.program.supervision === 'self-directed') ctx.addIssue({code:'custom',message:'Youth programmes require guardian supervision.'});
  if (p.age_group === 'under5' && (p.program.supervision !== 'caregiver-guided-play' || !['general','mobility'].includes(p.goal) || p.experience !== 'beginner' || p.minutes > 15 || p.equipment.length)) ctx.addIssue({code:'custom',message:'Under-5 content must be short caregiver-guided play, without gym equipment or adult training goals.'});
  for (const week of p.program.weeks) {
    if (week.workouts.length !== p.days || new Set(week.workouts.map(w=>w.offset)).size !== p.days) ctx.addIssue({code:'custom',message:'Programme frequency and unique training days must agree.'});
    if (week.workouts.some(w=>w.variants.some(v=>v.minutes>p.minutes))) ctx.addIssue({code:'custom',message:'Every difficulty alternative must fit the reviewed time limit.'});
    for(const slot of week.workouts) {
      const durations=slot.variants.map(v=>v.exercises.reduce((n,e)=>n+e.minSeconds+e.restSeconds,0));
      if(durations.some((n,i)=>i>0&&n<durations[i-1])) ctx.addIssue({code:'custom',message:'Alternatives must be ordered from easiest to hardest.'});
    }
  }
  const days=p.program.weeks.flatMap((w,i)=>w.workouts.map(s=>i*7+s.offset)).sort((a,b)=>a-b);
  if(days.some((day,i)=>i>0&&day-days[i-1]<p.program.minimumRecoveryDays))ctx.addIssue({code:'custom',message:'Scheduled workouts must honour the reviewed recovery interval.'});
});
