class ApiClient {
  private baseUrl: string = '';
  private tokenGetter: (() => string | null) | null = null;

  setBaseUrl(url: string) {
    this.baseUrl = url;
  }

  setToken(getter: () => string | null) {
    this.tokenGetter = getter;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const token = this.tokenGetter?.();
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();

// Auth API
export const auth = {
  register: (data: any) => apiClient.post('/auth/register', data),
  login: (data: any) => apiClient.post('/auth/login', data),
  refresh: (data: any) => apiClient.post('/auth/refresh', data),
  me: () => apiClient.get('/auth/me'),
};

// SOS API
export const sos = {
  episodes: {
    start: (data: any) => apiClient.post('/sos/episodes', data),
    end: (id: string, data: any) => apiClient.post(`/sos/episodes/${id}/end`, data),
    list: (since?: string) => {
      const params = since ? `?since=${since}` : '';
      return apiClient.get(`/sos/episodes${params}`);
    },
  },
};

// Anxiety API
export const anxiety = {
  journal: {
    create: (data: any) => apiClient.post('/anxiety/journal', data),
    list: () => apiClient.get('/anxiety/journal'),
  },
  programs: {
    list: () => apiClient.get('/anxiety/programs'),
    steps: (slug: string) => apiClient.get(`/anxiety/programs/${slug}/steps`),
    complete: (slug: string, day: number, data?: any) =>
      apiClient.post(`/anxiety/programs/${slug}/steps/${day}/complete`, data),
  },
};

// Conversations API
export const conversations = {
  sessions: {
    create: (data?: any) => apiClient.post('/chat/sessions', data),
    get: (id: string) => apiClient.get(`/chat/sessions/${id}`),
    list: (limit?: number) => {
      const params = limit ? `?limit=${limit}` : '';
      return apiClient.get(`/chat/sessions${params}`);
    },
    summarize: (id: string) => apiClient.post(`/chat/sessions/${id}/summarize`),
  },
  messages: {
    create: (sessionId: string, data: any) =>
      apiClient.post(`/chat/sessions/${sessionId}/messages`, data),
  },
};

// Orchestrator API
export const orchestrator = {
  crisis: (data?: any) => apiClient.post('/orchestrator/crisis', data),
  reflect: (data?: any) => apiClient.post('/orchestrator/reflect', data),
  plan: (data?: any) => apiClient.post('/orchestrator/plan', data),
};

// Insights API
export const insights = {
  weekly: () => apiClient.get('/insights/weekly'),
  recs: () => apiClient.get('/insights/recs'),
};
