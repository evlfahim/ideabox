import type { Idea, NewIdeaInput } from './types.js';

export interface StoreAdapter {
  list(): Promise<Idea[]>;
  get(id: string): Promise<Idea | null>;
  create(input: NewIdeaInput & { id: string; createdAt: string; updatedAt: string }): Promise<Idea>;
  update(id: string, patch: Partial<Omit<Idea, 'id' | 'createdAt'>>): Promise<Idea | null>;
  delete(id: string): Promise<boolean>;
  replaceAll(ideas: Idea[]): Promise<void>;
}
