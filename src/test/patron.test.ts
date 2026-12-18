import { describe, expect, it } from 'vitest';
import * as pricing from '../data/pricing';
import { commercial, estimateRegulars, plannerPlans, plans, rand } from '../lib/patron';

describe('regulars estimates', () => {
  it('matches the supplied R150, 300 guests, 8% example', () => {
    expect(estimateRegulars(150, 300, 8)).toEqual({ monthlyVisits: 104, monthlyRevenue: 15588, annualRevenue: 187056 });
  });
  it('does not project revenue without extra returning guests', () => {
    expect(estimateRegulars(150, 300, 0)).toEqual({ monthlyVisits: 0, monthlyRevenue: 0, annualRevenue: 0 });
  });
});

describe('website prices', () => {
  it('lists the three plans at R399, R749 and R2,999', () => {
    expect(plans.map((plan) => [plan.name, plan.price])).toEqual([['Starter', 399], ['Growth', 749], ['Done for you', 2999]]);
  });
  it('marks only Growth as best value', () => {
    expect(plans.map((plan) => plan.tag)).toEqual([undefined, 'Best value', undefined]);
  });
  it('charges R300 once for setup and R0.45 for an SMS', () => {
    expect([commercial.setup, commercial.smsPrice, commercial.newDesign]).toEqual([300, 0.45, 250]);
  });
  it('offers the first three restaurants a lower price for three months', () => {
    expect([commercial.foundingSpots, commercial.discountMonths, commercial.foundingSetup]).toEqual([3, 3, 150]);
    expect(commercial.foundingMonthly).toEqual([299, 559, 2249]);
  });
  it('keeps founding prices below the normal ones', () => {
    commercial.foundingMonthly.forEach((price, index) => expect(price).toBeLessThan(plans[index]!.price));
    expect(commercial.foundingSetup).toBeLessThan(commercial.setup);
  });
  it('shows the same monthly prices in the compare table', () => {
    expect(pricing.compareRows[0]).toEqual(['Price a month', 'R0', ...plans.map((plan) => rand(plan.price))]);
  });
  it('uses no long dashes in any price wording', () => {
    expect(JSON.stringify(pricing)).not.toMatch(/[\u2013\u2014]/);
  });
  it('offers the planner the same fees', () => {
    expect(plannerPlans).toEqual(plans.map((plan) => ({ name: plan.name, fee: plan.price })));
  });
});
