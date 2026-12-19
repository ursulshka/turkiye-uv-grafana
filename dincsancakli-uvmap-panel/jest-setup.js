// Jest setup provided by Grafana scaffolding
import './.config/jest-setup';

// Testlerde gerçek ağ bağlantısı kurulmasın: jsdom'un WebSocket'i yerine hiçbir yere bağlanmayan bir sınıf.
// Canlı veri testleri (src/live.test.ts) kendi sahte sunucu sınıflarını açıkça verir.
class InertWebSocket {
  constructor() {
    this.readyState = 0;
  }
  close() {}
  send() {}
}
global.WebSocket = InertWebSocket;
