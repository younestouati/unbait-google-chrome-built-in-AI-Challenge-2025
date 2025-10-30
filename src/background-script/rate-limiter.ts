import Bottleneck from "bottleneck";

export class RateLimiter {
  private limiter: Bottleneck;
  private defaultMinTime: number;
  constructor(minTimeBetweenRequests: number) {
    const minTimeBetweenRequestsInMs = minTimeBetweenRequests * 1000;

    this.limiter = new Bottleneck({
      minTime: minTimeBetweenRequestsInMs,
    });

    this.defaultMinTime = minTimeBetweenRequestsInMs;
  }

  public async fetch(
    input: RequestInfo,
    init?: RequestInit,
    timeout?: number
  ): Promise<Response> {
    return this.limiter.schedule(async () => {
      const controller = new AbortController();
      const signal = controller.signal;
      if (timeout !== undefined) {
        setTimeout(() => controller.abort(), timeout);
      }

      try {
        const response = await fetch(input, { ...init, signal });

        if (response.status === 429 || response.status === 503) {
            const retryAfter = response.headers.get('Retry-After');
            if (retryAfter !== null) {
                this.limiter.updateSettings({minTime: parseInt(retryAfter) * 1000});
            }

            throw new Error('Too many requests');
        } 

        this.limiter.updateSettings({minTime: this.defaultMinTime});

        return response;
      } catch (error: any) {
        if (error.name === "AbortError") {
          throw new Error("Fetch request timed out");
        } else {
          throw error;
        }
      }
    });
  }
}