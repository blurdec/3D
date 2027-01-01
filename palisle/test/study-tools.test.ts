import { describe, expect, test } from 'vitest';
import { homeOf, nextMonday, quietHours, reminders, suggestedMinutes } from '../src/study-tools';
import { put } from '../src/things';

describe('study tools', () => {
  test('validates stored home preferences and keeps each original menu available', () => {
    const data=put({},'home:layout',{start:'radio',order:['group','group','unknown','plan']},1);
    // Study groups left the top bar for the house, which takes the place a saved order had given them.
    expect(homeOf(data)).toEqual({start:'radio',order:['home','plan','radio','friends','me','bag']});
    expect(homeOf(put(data,'home:layout',{start:'unknown'},2)).start).toBe('island');
  });
  test('handles a quiet window across midnight and resumes exactly at its end', () => {
    for(const time of ['22:00','23:59','00:00','06:59']) expect(quietHours(time,'22:00','07:00')).toBe(true);
    expect(quietHours('07:00','22:00','07:00')).toBe(false);
    expect(quietHours('13:00','12:00','14:00')).toBe(true);
    expect(quietHours('13:00','12:00','12:00')).toBe(false);
  });
  test('lists only nearby lessons and exams when reminders are enabled', () => {
    const morning=new Date(2026,11,28,8,30).getTime();
    let data=put({},'planner:reminders',{enabled:true,from:'22:00',to:'07:00'},1);
    data=put(data,'lesson:science01',{title:'Science',room:'203',day:'2026-12-28',start:'09:00',end:'10:00',repeat:0},2);
    data=put(data,'exam:paper0001',{n:'Final',d:'2026-12-30'},3);
    expect(reminders(data,morning)?.lessons.map(x=>x.title)).toEqual(['Science']);
    expect(reminders(data,new Date(2026,11,28,23).getTime())).toBeUndefined();
    expect(reminders({},morning)).toBeUndefined();
  });
  test('schedules recommendations for the next Monday across New Year', () => {
    expect(nextMonday(new Date(2026,11,31,12).getTime())).toBe('2027-01-04');
    expect(suggestedMinutes(101)).toBe(90);
    expect(suggestedMinutes(0)).toBe(30);
  });
});
