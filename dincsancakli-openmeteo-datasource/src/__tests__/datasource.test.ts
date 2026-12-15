import { lastValueFrom } from 'rxjs';
import { DataQueryRequest, DataSourceInstanceSettings } from '@grafana/data';
import { CITIES } from '../shared/cities';
import { DataSource } from '../datasource';
import { UvDataSourceOptions, UvQuery } from '../types';
import { fakeLocations } from '../test-utils/fixtures';

class TestableDataSource extends DataSource {
  clock = 0;
  calls: string[] = [];
  handler: (path: string) => unknown = () => {
    throw new Error('no handler');
  };
  constructor(settings: Partial<DataSourceInstanceSettings<UvDataSourceOptions>> = {}) {
    super({
      url: '/proxy',
      jsonData: { cacheMinutes: 15 },
      ...settings,
    } as DataSourceInstanceSettings<UvDataSourceOptions>);
    this.now = () => this.clock;
  }
  /** Fake dashboard variable substitution: $city -> variables.city */
  vars: Record<string, string> = {};
  protected interpolate(text: string | undefined) {
    return text?.replace(/\$\{?(\w+)\}?/g, (_, name: string) => this.vars[name] ?? '');
  }
  protected async get(path: string) {
    this.calls.push(path);
    return this.handler(path);
  }
}

const request = (targets: UvQuery[]) => ({ targets }) as unknown as DataQueryRequest<UvQuery>;
const respondFor = (path: string) => {
  const url = new URL(`https://x${path}`);
  const n = url.searchParams.get('latitude')!.split(',').length;
  return fakeLocations(CITIES.slice(0, n), 2);
};

describe('DataSource.query', () => {
  it('returns hourly and daily frames for all 81 provinces with ONE http call', async () => {
    const ds = new TestableDataSource();
    ds.handler = (path) => fakeLocations(CITIES, Number(new URL(`https://x${path}`).searchParams.get('forecast_days')));
    const res = await ds.query(request([{ refId: 'A' }]));
    expect(ds.calls).toHaveLength(1);
    expect(res.data).toHaveLength(2);
    expect(res.data[0].length).toBe(81 * 48);
  });

  it('serves repeated identical queries from the cache until it expires', async () => {
    const ds = new TestableDataSource();
    ds.handler = respondFor;
    await ds.query(request([{ refId: 'A', cities: '34' }]));
    await ds.query(request([{ refId: 'A', cities: '34' }]));
    expect(ds.calls).toHaveLength(1);
    ds.clock = 16 * 60_000;
    await ds.query(request([{ refId: 'A', cities: '34' }]));
    expect(ds.calls).toHaveLength(2);
  });

  it('does not cache failures', async () => {
    const ds = new TestableDataSource();
    ds.handler = () => {
      throw { status: 503 };
    };
    await expect(ds.query(request([{ refId: 'A', cities: '34' }]))).rejects.toThrow(/503/);
    ds.handler = respondFor;
    await expect(ds.query(request([{ refId: 'A', cities: '34' }]))).resolves.toBeTruthy();
    expect(ds.calls).toHaveLength(2);
  });

  it('turns an unreachable API into a readable error', async () => {
    const ds = new TestableDataSource();
    ds.handler = () => {
      throw { status: 0 };
    };
    await expect(ds.query(request([{ refId: 'A' }]))).rejects.toThrow(/ulaşılamıyor/);
  });

  it('rejects unknown cities before calling the API', async () => {
    const ds = new TestableDataSource();
    await expect(ds.query(request([{ refId: 'A', cities: 'Atlantis' }]))).rejects.toThrow(/Atlantis/);
    expect(ds.calls).toHaveLength(0);
  });

  it('skips hidden queries', async () => {
    const ds = new TestableDataSource();
    const res = await ds.query(request([{ refId: 'A', hide: true }]));
    expect(res.data).toHaveLength(0);
  });
});

describe('DataSource.testDatasource', () => {
  it('reports success with a sample size', async () => {
    const ds = new TestableDataSource();
    ds.handler = () =>
      fakeLocations(
        CITIES.filter((c) => c.plate === 34),
        1
      );
    const res = await ds.testDatasource();
    expect(res.status).toBe('success');
    expect(res.message).toMatch(/24/);
  });
  it('reports readable errors', async () => {
    const ds = new TestableDataSource();
    ds.handler = () => {
      throw { status: 429 };
    };
    const res = await ds.testDatasource();
    expect(res.status).toBe('error');
    expect(res.message).toMatch(/limit/);
  });
});

describe('DataSource.askAssistant', () => {
  const antalya = CITIES.filter((c) => c.plate === 7);
  // clock is 0 => 1970; give the data source a "now" matching the fixture dates (2026-12-13 12:00 Istanbul)
  const NOW = Date.UTC(2026, 11, 13, 9);

  class AiDataSource extends TestableDataSource {
    llmReply: string | Error = 'Antalya yarın UV 2,3–4,5.';
    llmCalls = 0;
    protected async callLlm() {
      this.llmCalls++;
      if (this.llmReply instanceof Error) {
        throw this.llmReply;
      }
      return this.llmReply;
    }
  }
  const make = (ai: boolean) => {
    const ds = new AiDataSource({ jsonData: ai ? { aiBaseUrl: 'https://llm.test/v1', aiModel: 'm' } : {} });
    ds.clock = NOW;
    ds.handler = () => fakeLocations(antalya, 2);
    return ds;
  };
  const Q = "Yarın 12-15 arası Antalya'da olacağım";

  it('answers from the data (template) when no LLM is configured', async () => {
    const ds = make(false);
    const res = await ds.askAssistant(Q);
    expect(res.status).toBe('ok');
    expect(res.source).toBe('template');
    expect(res.answer).toContain('UV 2,3–4,5 (Orta)');
    expect(ds.llmCalls).toBe(0);
    expect(ds.calls).toHaveLength(1);
  });

  it('uses the LLM text when every number is verified, and appends the disclaimer', async () => {
    const ds = make(true);
    const res = await ds.askAssistant(Q);
    expect(res.source).toBe('llm');
    expect(res.answer).toContain('Antalya yarın UV 2,3–4,5.');
    expect(res.answer).toContain('tıbbi tavsiye değildir');
    expect(res.flagged).toEqual([]);
  });

  it('falls back to the template and reports flagged numbers when the LLM invents one', async () => {
    const ds = make(true);
    ds.llmReply = 'Yarın Antalya UV 9, çok tehlikeli.';
    const res = await ds.askAssistant(Q);
    expect(res.source).toBe('template');
    expect(res.flagged).toEqual(['9']);
    expect(res.llmRaw).toBe('Yarın Antalya UV 9, çok tehlikeli.');
    expect(res.answer).not.toContain('UV 9');
  });

  it('falls back to the template when the LLM call fails', async () => {
    const ds = make(true);
    ds.llmReply = Object.assign(new Error('x'), { status: 429 });
    const res = await ds.askAssistant(Q);
    expect(res.source).toBe('template');
    expect(res.status).toBe('ok');
    expect(res.llmNote).toMatch(/limit/);
  });

  it('answers "veri yok" without calling the LLM when the day is not in the forecast', async () => {
    const ds = make(true);
    const res = await ds.askAssistant("Yarından sonra Antalya'da öğlen");
    expect(res.status).toBe('no_data');
    expect(res.answer).toMatch(/verisi yok/);
    expect(ds.llmCalls).toBe(0);
  });

  it('asks again when the city is unknown, without any request', async () => {
    const ds = make(true);
    const res = await ds.askAssistant('Hava nasıl olacak?');
    expect(res.status).toBe('not_understood');
    expect(ds.calls).toHaveLength(0);
  });

  it('returns a readable error when Open-Meteo is unreachable', async () => {
    const ds = make(true);
    ds.handler = () => {
      throw { status: 0 };
    };
    const res = await ds.askAssistant(Q);
    expect(res.status).toBe('error');
    expect(res.answer).toMatch(/ulaşılamıyor/);
  });
});

describe('dashboard variables', () => {
  it('metricFindQuery returns the 81 provinces (name -> plate)', async () => {
    const ds = new TestableDataSource();
    const values = await ds.metricFindQuery('cities');
    expect(values).toHaveLength(81);
    expect(values[6]).toEqual({ text: 'Antalya', value: '7' });
    expect(await ds.metricFindQuery({ query: '' })).toHaveLength(81);
  });

  it('rejects an unknown variable query with a readable message', async () => {
    const ds = new TestableDataSource();
    await expect(ds.metricFindQuery('ilceler')).rejects.toThrow(/cities/);
  });

  it('substitutes $city in the cities field before resolving provinces (single and multi value)', async () => {
    const ds = new TestableDataSource();
    ds.handler = respondFor;
    ds.vars = { city: '7' };
    const res = await ds.query(request([{ refId: 'A', cities: '$city', mode: 'hourly' }]));
    expect(res.data[0].length).toBe(48);
    expect(res.data[0].fields.find((f: { name: string }) => f.name === 'city').values[0]).toBe('Antalya');
    ds.vars = { city: '34,6' };
    const two = await ds.query(request([{ refId: 'A', cities: '${city}', mode: 'hourly' }]));
    expect(two.data[0].length).toBe(96);
  });

  it('still reports an unknown city after substitution', async () => {
    const ds = new TestableDataSource();
    ds.vars = { city: 'Atlantis' };
    await expect(ds.query(request([{ refId: 'A', cities: '$city' }]))).rejects.toThrow(/Atlantis/);
  });
});

describe('variable support (Grafana 13)', () => {
  it('declares custom variable support whose query returns the 81 provinces', async () => {
    const ds = new TestableDataSource({ url: '/api/proxy', jsonData: {} } as never);
    expect(ds.variables).toBeDefined();
    const support = ds.variables as unknown as {
      query: (r: unknown) => import('rxjs').Observable<{ data: Array<{ text: string; value: string }> }>;
    };
    for (const target of [{ refId: 'variable', query: 'cities' }, 'cities', undefined]) {
      const res = await lastValueFrom(support.query({ targets: [target] }));
      expect(res.data).toHaveLength(81);
      expect(res.data.find((c) => c.text === 'Antalya')?.value).toBe('7');
    }
  });
});
