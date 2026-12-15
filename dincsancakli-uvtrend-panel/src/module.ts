import { PanelPlugin } from '@grafana/data';
import { DEFAULT_OPTIONS, UvTrendOptions } from './types';
import { UvTrendPanel } from './components/UvTrendPanel';

export const plugin = new PanelPlugin<UvTrendOptions>(UvTrendPanel).setPanelOptions((builder) => {
  return builder
    .addTextInput({
      path: 'city',
      name: 'İl (plaka ya da ad)',
      description:
        'Boş bırakılırsa veride gelen ilk il gösterilir. Pano değişkeni kullanmak için veri sorgusunda "Şehirler" alanına $city yazın.',
      defaultValue: DEFAULT_OPTIONS.city,
    })
    .addBooleanSwitch({
      path: 'showBands',
      name: 'DSÖ renk bantları',
      defaultValue: DEFAULT_OPTIONS.showBands,
    })
    .addBooleanSwitch({
      path: 'showClearSky',
      name: 'Açık gökyüzü tahmini (kesikli çizgi)',
      description: 'Bulutsuz gökyüzünde beklenen UV. Gerçek tahminle arasındaki fark bulutların etkisidir.',
      defaultValue: DEFAULT_OPTIONS.showClearSky,
    })
    .addBooleanSwitch({
      path: 'showNow',
      name: '"Şimdi" çizgisi',
      defaultValue: DEFAULT_OPTIONS.showNow,
    })
    .addBooleanSwitch({
      path: 'showPeaks',
      name: 'Günlük tepe noktaları',
      defaultValue: DEFAULT_OPTIONS.showPeaks,
    });
});
