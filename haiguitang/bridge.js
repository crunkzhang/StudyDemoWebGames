(function () {
  const pending = {};
  let seq = 0;

  function arm(callId, timeoutMs) {
    const p = pending[callId];
    if (!p) return;
    clearTimeout(p.timer);
    p.timer = setTimeout(() => {
      delete pending[callId];
      p.reject({ code: "TIMEOUT", message: "AI 响应超时" });
    }, timeoutMs);
  }

  window.WCGameBridge = {
    call(method, params, timeoutMs = 30000) {
      return new Promise((resolve, reject) => {
        const callId = "c_" + (++seq);
        pending[callId] = { resolve, reject, timer: null };
        arm(callId, timeoutMs);
        window.webkit.messageHandlers.WCGameBridge.postMessage({ callId, method, params });
      });
    },
    // 流式:onDelta 收到增量文本;Promise 在结束时 resolve 最终 data
    callStream(method, params, onDelta, timeoutMs = 60000) {
      return new Promise((resolve, reject) => {
        const callId = "c_" + (++seq);
        pending[callId] = { resolve, reject, timer: null, onDelta, timeoutMs };
        arm(callId, timeoutMs);
        window.webkit.messageHandlers.WCGameBridge.postMessage({ callId, method, params, stream: true });
      });
    },
    _emit(callId, obj) {
      const p = pending[callId];
      if (!p) return;
      arm(callId, p.timeoutMs || 60000);   // 每个增量重置超时
      if (p.onDelta && obj && typeof obj.delta === "string") p.onDelta(obj.delta);
    },
    _resolve(callId, res) {
      const p = pending[callId];
      if (!p) return;
      clearTimeout(p.timer);
      delete pending[callId];
      res.ok ? p.resolve(res.data) : p.reject(res.error);
    }
  };
})();
