import { PanelPlugin } from '@grafana/data';
import { DEFAULT_LIVE_URL, UvMapOptions } from './types';
import { UvMapPanel } from './components/UvMapPanel';

export const plugin = new PanelPlugin<UvMapOptions>(UvMapPanel).setPanelOptions((builder) => {
  return builder
    .addRadio({
      path: 'displayMode',
      name: 'Görünüm',
      description: 'İller harita üzerinde nasıl renklendirilsin?',
      defaultValue: 'relief',
      settings: {
        options: [
          { value: 'areas', label: 'İl alanları' },
          { value: 'points', label: 'İl merkezleri' },
          { value: 'both', label: 'İkisi birden' },
          { value: 'relief', label: 'Kabartma (3D)' },
        ],
      },
    })
    .addBooleanSwitch({
      path: 'showLabels',
      name: 'İl adlarını göster',
      defaultValue: false,
    })
    .addBooleanSwitch({
      path: 'showLegend',
      name: 'DSÖ renk açıklamasını göster',
      defaultValue: true,
    })
    .addBooleanSwitch({
      path: 'showAlerts',
      name: 'Uyarı kartlarını göster',
      category: ['Uyarılar'],
      defaultValue: true,
    })
    .addSliderInput({
      path: 'alertThreshold',
      name: 'Uyarı eşiği (UV)',
      description: 'Seçili saatte UV değeri bu sayı ve üstünde olan iller uyarı kartında listelenir.',
      category: ['Uyarılar'],
      defaultValue: 3,
      settings: { min: 1, max: 14, step: 1 },
      showIf: (o) => o.showAlerts,
    })
    .addBooleanSwitch({
      path: 'showAssistant',
      name: 'AI asistanını göster',
      description:
        'Panelin veri kaynağı "Türkiye UV (Open-Meteo)" olmalı. Cevaplar genel bilgilendirmedir, tıbbi tavsiye değildir.',
      category: ['AI asistanı'],
      defaultValue: true,
    })
    .addBooleanSwitch({
      path: 'liveEnabled',
      name: 'Canlı veri (WebSocket)',
      description:
        'Açıkken panel, uv-live-server sunucusundan 81 ilin anlık UV değerini WebSocket ile alır ve "şimdi" görünümünde bunu gösterir.',
      category: ['Canlı veri'],
      defaultValue: true,
    })
    .addTextInput({
      path: 'liveUrl',
      name: 'WebSocket adresi',
      category: ['Canlı veri'],
      defaultValue: DEFAULT_LIVE_URL,
      showIf: (o) => o.liveEnabled,
    });
});
