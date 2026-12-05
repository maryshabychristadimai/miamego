import { describe,it,expect } from 'vitest';
import { addDays,format } from 'date-fns';
import { eventSchema,plannerSearch } from '@/lib/event-schema';
const valid=()=>({name:'Team lunch',occasion:'Team party',event_date:format(addDays(new Date(),2),'yyyy-MM-dd'),guest_count:12,total_budget:240,currency:'USD'});
describe('Event rules',()=>{
 it('accepts omitted optional guest names',()=>{expect(eventSchema.parse(valid()).guest_names).toEqual([]);});
 it('ignores empty optional guest names',()=>{expect(eventSchema.parse({...valid(),guest_names:['','  ','Mary']}).guest_names).toEqual(['Mary']);});
 it('requires a future date',()=>{expect(eventSchema.safeParse({...valid(),event_date:format(new Date(),'yyyy-MM-dd')}).success).toBe(false);});
 it('preserves the planner fields through authentication',()=>{expect(plannerSearch({occasion:'Birthday',date:'2027-01-06',guests:'12',budget:'240',currency:'USD',next:'create'})).toEqual({occasion:'Birthday',date:'2027-01-06',guests:'12',budget:'240',currency:'USD',next:'create'});});
 it('only accepts local destinations',()=>{expect(plannerSearch({next:'https://other.example/'}).next).toBeUndefined();});
});
