---
name: react-native-mobile-development
description: Build production-ready React Native mobile applications with best practices for frontend architecture, performance optimization, and Supabaseß backend integration. Use when users are building mobile apps, structuring React Native projects, optimizing rendering performance, implementing authentication/data patterns with Supabase, or solving common mobile development challenges.
---

# React Native Mobile Development with Supabase

Build performant, maintainable mobile applications using React Native and Supabase.

## Project Structure

Organize projects for scalability and maintainability:

```
src/
├── components/          # Reusable UI components
│   ├── common/         # Button, Input, Card, etc.
│   └── features/       # Feature-specific components
├── screens/            # Screen components (one per route)
├── navigation/         # Navigation configuration
├── services/           # API calls and external services
│   └── supabase/      # Supabase client and queries
├── hooks/              # Custom React hooks
├── utils/              # Helper functions
├── constants/          # Colors, sizes, API keys
├── types/              # TypeScript types/interfaces
└── context/            # React Context providers
```

## Frontend Best Practices

### Component Architecture

**Keep components small and focused:**
```typescript
// ✅ GOOD - Single responsibility
const UserAvatar = ({ uri, size = 40 }) => (
  <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
);

const UserCard = ({ user }) => (
  <View>
    <UserAvatar uri={user.avatar} />
    <Text>{user.name}</Text>
  </View>
);

// ❌ BAD - Too many responsibilities
const UserSection = ({ user, onEdit, onDelete, showStats, ... }) => {
  // 200 lines of mixed concerns
};
```

**Use composition over props drilling:**
```typescript
// ✅ GOOD
<Card>
  <Card.Header>
    <Avatar />
    <Title />
  </Card.Header>
  <Card.Body>{children}</Card.Body>
</Card>

// ❌ BAD
<Card title="..." avatar="..." showHeader={true} headerAlign="..." />
```

### State Management

**Choose the right tool for the scope:**

```typescript
// Local state - useState
const [isOpen, setIsOpen] = useState(false);

// Shared state across nearby components - Context
const ThemeContext = createContext();

// Global app state - Zustand (recommended for React Native)
import { create } from 'zustand';

const useUserStore = create((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  logout: () => set({ user: null }),
}));

// Server state - React Query (for Supabase data)
import { useQuery } from '@tanstack/react-query';

const { data, isLoading } = useQuery({
  queryKey: ['posts'],
  queryFn: () => supabase.from('posts').select('*'),
});
```

**State management decision tree:**
- **Local component state?** → `useState`
- **Form state?** → `react-hook-form`
- **Server data?** → `@tanstack/react-query`
- **Global UI state?** → `zustand`
- **Don't use Redux** unless you have a specific need (overkill for most mobile apps)

### Performance Optimization

**1. List Rendering - Use FlatList/FlashList correctly:**

```typescript
// ✅ GOOD - Optimized FlatList
import { FlashList } from '@shopify/flash-list';

<FlashList
  data={items}
  renderItem={({ item }) => <ListItem item={item} />}
  estimatedItemSize={100}
  keyExtractor={(item) => item.id}
  // CRITICAL: Prevent re-renders
  removeClippedSubviews
  maxToRenderPerBatch={10}
  windowSize={5}
/>

// ❌ BAD - Rendering array with .map()
<ScrollView>
  {items.map(item => <ListItem key={item.id} item={item} />)}
</ScrollView>
```

**2. Memoization - Prevent unnecessary re-renders:**

```typescript
import { memo, useMemo, useCallback } from 'react';

// Memoize expensive components
const ListItem = memo(({ item, onPress }) => (
  <TouchableOpacity onPress={() => onPress(item.id)}>
    <Text>{item.title}</Text>
  </TouchableOpacity>
));

// Memoize callbacks passed to children
const ParentComponent = () => {
  const handlePress = useCallback((id) => {
    console.log('Pressed:', id);
  }, []); // Dependencies array is critical

  return <ListItem item={item} onPress={handlePress} />;
};

// Memoize expensive calculations
const ExpensiveComponent = ({ data }) => {
  const processedData = useMemo(() => {
    return data.map(item => heavyCalculation(item));
  }, [data]);

  return <View>{processedData}</View>;
};
```

**3. Image Optimization:**

```typescript
// ✅ GOOD - Optimized images
import FastImage from 'react-native-fast-image';

<FastImage
  source={{ 
    uri: imageUrl,
    priority: FastImage.priority.normal,
  }}
  style={{ width: 300, height: 200 }}
  resizeMode={FastImage.resizeMode.cover}
/>

// For Supabase Storage images, add transformations:
const imageUrl = supabase.storage
  .from('avatars')
  .getPublicUrl('user.jpg', {
    transform: {
      width: 200,
      height: 200,
      resize: 'cover',
    }
  }).data.publicUrl;
```

**4. Avoid These Performance Killers:**

```typescript
// ❌ BAD - Anonymous functions in render
<FlatList
  data={items}
  renderItem={({ item }) => <Item onPress={() => handlePress(item)} />}
/>

// ✅ GOOD - Stable callbacks
const renderItem = useCallback(({ item }) => (
  <Item item={item} onPress={handlePress} />
), [handlePress]);

<FlatList data={items} renderItem={renderItem} />

// ❌ BAD - Inline styles (creates new object every render)
<View style={{ marginTop: 10, padding: 20 }} />

// ✅ GOOD - Static styles
const styles = StyleSheet.create({
  container: { marginTop: 10, padding: 20 }
});
<View style={styles.container} />
```

## Supabase Backend Integration

### Architecture Decision Tree

**Where should logic live?**

```
Does it need API keys/secrets that shouldn't be exposed?
├─ YES → Edge Function
└─ NO ↓

Does it require admin privileges (bypassing RLS)?
├─ YES → Edge Function with service_role key
└─ NO ↓

Is it simple CRUD with proper RLS policies?
├─ YES → Client-side with supabase.from()
└─ NO ↓

Is it triggered automatically by database events?
├─ YES → Database Trigger
└─ NO ↓

Is it complex business logic that changes frequently?
├─ YES → Edge Function (easier to update than client apps)
└─ NO → Client-side
```

**Common Patterns:**
- **Auth (email/password, OAuth)** → Client-side `supabase.auth`
- **Auth with invite codes** → Edge Function
- **Reading posts with RLS** → Client-side `supabase.from('posts').select()`
- **Creating posts** → Client-side with RLS policy
- **Sending emails after signup** → Database Trigger or Edge Function
- **Payment processing** → Edge Function (never client-side!)
- **Image upload** → Client-side to Storage
- **Image processing** → Edge Function
- **Webhooks from external services** → Edge Function

### Setup

```typescript
// src/services/supabase/config.ts
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

### Authentication Patterns

**Auth Architecture Decision:**
- **Basic auth (email/password, OAuth)** → Client-side using `supabase.auth` (shown below)
- **Custom auth logic** (invitation codes, complex validation) → Edge Functions
- **Post-signup actions** (create profile, send welcome email) → Database Triggers or Edge Functions
- **Session management** → Client-side (Supabase handles automatically)

**✅ Use Client-Side Auth (Most Common):**
```typescript
// src/services/supabase/auth.ts
export const authService = {
  signUp: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });
    if (error) throw error;
    return data;
  },

  signIn: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    return data;
  },

  signOut: async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  getCurrentUser: async () => {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) throw error;
    return user;
  },

  // OAuth (client-side redirect)
  signInWithGoogle: async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
    });
    if (error) throw error;
    return data;
  },
};

// Auth state management with React Query
import { useQuery } from '@tanstack/react-query';

export const useAuth = () => {
  return useQuery({
    queryKey: ['user'],
    queryFn: authService.getCurrentUser,
    staleTime: Infinity, // User data rarely changes
  });
};
```

**🔧 Use Edge Functions When:**
- Custom validation (e.g., invitation codes, domain restrictions)
- Server-side only operations (payment processing, external API calls with secrets)
- Complex business logic that shouldn't be exposed client-side
- Rate limiting beyond RLS

```typescript
// supabase/functions/signup-with-invite/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const { email, password, inviteCode } = await req.json();

  // Verify invite code (server-side validation)
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, // Service role for admin actions
  );

  const { data: invite } = await supabase
    .from('invites')
    .select('*')
    .eq('code', inviteCode)
    .eq('used', false)
    .single();

  if (!invite) {
    return new Response(JSON.stringify({ error: 'Invalid invite code' }), {
      status: 400,
    });
  }

  // Create user
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authError) {
    return new Response(JSON.stringify({ error: authError.message }), {
      status: 400,
    });
  }

  // Mark invite as used
  await supabase
    .from('invites')
    .update({ used: true, used_by: authData.user.id })
    .eq('id', invite.id);

  return new Response(JSON.stringify({ user: authData.user }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});

// Client-side: Call Edge Function
const signUpWithInvite = async (email: string, password: string, inviteCode: string) => {
  const { data, error } = await supabase.functions.invoke('signup-with-invite', {
    body: { email, password, inviteCode },
  });
  
  if (error) throw error;
  return data;
};
```

**Database Triggers for Post-Auth Actions:**
When you need something to happen automatically after signup (like creating a profile):

```sql
-- Create profiles table
CREATE TABLE profiles (
  id UUID REFERENCES auth.users PRIMARY KEY,
  username TEXT UNIQUE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger: Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### Data Fetching with React Query

```typescript
// src/hooks/usePosts.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export const usePosts = () => {
  return useQuery({
    queryKey: ['posts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('posts')
        .select('*, author:profiles(name, avatar)')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });
};

export const useCreatePost = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (newPost) => {
      const { data, error } = await supabase
        .from('posts')
        .insert(newPost)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      // Invalidate and refetch posts
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
};

// Usage in component
const PostsScreen = () => {
  const { data: posts, isLoading } = usePosts();
  const createPost = useCreatePost();

  const handleCreate = () => {
    createPost.mutate({ title: 'New Post', content: '...' });
  };

  if (isLoading) return <ActivityIndicator />;
  
  return (
    <FlatList
      data={posts}
      renderItem={({ item }) => <PostCard post={item} />}
    />
  );
};
```

### Real-time Subscriptions

```typescript
// src/hooks/useRealtimePosts.ts
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export const useRealtimePosts = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = supabase
      .channel('posts-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        (payload) => {
          // Invalidate queries when data changes
          queryClient.invalidateQueries({ queryKey: ['posts'] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
};

// Use in your screen
const PostsScreen = () => {
  useRealtimePosts(); // Auto-updates on DB changes
  const { data: posts } = usePosts();
  // ...
};
```

### File Upload

```typescript
// src/services/supabase/storage.ts
export const uploadAvatar = async (userId: string, fileUri: string) => {
  // Get file extension
  const fileExt = fileUri.split('.').pop();
  const fileName = `${userId}-${Date.now()}.${fileExt}`;

  // Read file (Expo)
  const response = await fetch(fileUri);
  const blob = await response.blob();

  // Upload to Supabase Storage
  const { data, error } = await supabase.storage
    .from('avatars')
    .upload(fileName, blob, {
      contentType: `image/${fileExt}`,
      upsert: true,
    });

  if (error) throw error;

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('avatars')
    .getPublicUrl(fileName);

  return publicUrl;
};
```

### Row Level Security (RLS) Patterns

Always enable RLS and create policies:

```sql
-- Enable RLS
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

-- Users can read all posts
CREATE POLICY "Posts are viewable by everyone"
  ON posts FOR SELECT
  USING (true);

-- Users can insert their own posts
CREATE POLICY "Users can create posts"
  ON posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own posts
CREATE POLICY "Users can update own posts"
  ON posts FOR UPDATE
  USING (auth.uid() = user_id);

-- Users can delete their own posts
CREATE POLICY "Users can delete own posts"
  ON posts FOR DELETE
  USING (auth.uid() = user_id);
```

## Common Mobile Problems & Solutions

### 1. Keyboard Management

```typescript
import { KeyboardAvoidingView, Platform } from 'react-native';

const FormScreen = () => (
  <KeyboardAvoidingView
    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    style={{ flex: 1 }}
  >
    <TextInput placeholder="Email" />
    <TextInput placeholder="Password" secureTextEntry />
  </KeyboardAvoidingView>
);
```

### 2. Safe Area Handling

```typescript
import { SafeAreaView } from 'react-native-safe-area-context';

const Screen = () => (
  <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1 }}>
    {/* Content automatically avoids notches/home indicators */}
  </SafeAreaView>
);
```

### 3. Loading States & Optimistic Updates

```typescript
const useUpdatePost = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, updates }) => {
      const { data, error } = await supabase
        .from('posts')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    // Optimistic update - UI updates immediately
    onMutate: async ({ id, updates }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      
      const previousPosts = queryClient.getQueryData(['posts']);
      
      queryClient.setQueryData(['posts'], (old) =>
        old.map(post => post.id === id ? { ...post, ...updates } : post)
      );
      
      return { previousPosts };
    },
    // Rollback on error
    onError: (err, variables, context) => {
      queryClient.setQueryData(['posts'], context.previousPosts);
    },
    // Refetch after success
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
};
```

### 4. Error Handling

```typescript
// src/utils/errorHandling.ts
export const handleSupabaseError = (error: any) => {
  // Map Supabase errors to user-friendly messages
  const errorMap = {
    'Invalid login credentials': 'Email or password is incorrect',
    'User already registered': 'An account with this email already exists',
    'JWT expired': 'Your session has expired. Please log in again.',
  };

  return errorMap[error.message] || 'Something went wrong. Please try again.';
};

// Usage
try {
  await authService.signIn(email, password);
} catch (error) {
  Alert.alert('Error', handleSupabaseError(error));
}
```

### 5. Network Status

```typescript
import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

export const useNetworkStatus = () => {
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsConnected(state.isConnected ?? false);
    });

    return unsubscribe;
  }, []);

  return isConnected;
};

// Show offline banner
const App = () => {
  const isConnected = useNetworkStatus();

  return (
    <>
      {!isConnected && <OfflineBanner />}
      <MainApp />
    </>
  );
};
```

## Environment Variables

```bash
# .env
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Never commit this file - add to .gitignore
```

## Essential Dependencies

```json
{
  "dependencies": {
    "expo": "~50.0.0",
    "react-native": "0.73.0",
    "@supabase/supabase-js": "^2.39.0",
    "@react-native-async-storage/async-storage": "^1.21.0",
    "@tanstack/react-query": "^5.17.0",
    "react-native-url-polyfill": "^2.0.0",
    "@shopify/flash-list": "^1.6.3",
    "react-native-fast-image": "^8.6.3",
    "zustand": "^4.4.7",
    "react-hook-form": "^7.49.3",
    "@react-native-community/netinfo": "^11.3.1",
    "react-native-safe-area-context": "^4.8.2"
  }
}
```

## Testing Strategy

```typescript
// Component testing with React Native Testing Library
import { render, fireEvent } from '@testing-library/react-native';

test('button press increments counter', () => {
  const { getByText } = render(<Counter />);
  const button = getByText('Increment');
  
  fireEvent.press(button);
  
  expect(getByText('Count: 1')).toBeTruthy();
});

// API testing - mock Supabase
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    from: jest.fn(() => ({
      select: jest.fn(() => Promise.resolve({ data: [], error: null })),
    })),
  })),
}));
```

## Critical Reminders

- **Always use FlatList/FlashList for lists** - never .map() in ScrollView
- **Memoize callbacks and expensive computations** - prevents unnecessary re-renders
- **Enable RLS on all Supabase tables** - security is not optional
- **Use React Query for server state** - don't store Supabase data in global state
- **Handle loading/error states** - mobile networks are unreliable
- **Test on physical devices** - simulator performance is misleading
- **Optimize images** - use FastImage and Supabase transformations
- **Follow Expo's upgrade path** - don't skip major versions
- **Use TypeScript** - catch errors at compile time, not runtime