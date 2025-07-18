export interface DatabaseCategory {
  id: string;
  name: string;
  description?: string;
  topicPath: string;
  questionCount: number;
  children: DatabaseCategory[];
}

// Type that extends the existing Topic interface with database-specific fields
export interface Topic {
  id: string;
  name: string;
  description?: string;
  topicPath?: string;
  questionCount?: number;
  children?: Topic[];
}