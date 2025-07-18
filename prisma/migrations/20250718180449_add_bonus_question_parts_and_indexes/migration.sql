-- CreateTable
CREATE TABLE "bonus_question_parts" (
    "id" TEXT NOT NULL,
    "question_id" TEXT NOT NULL,
    "part_text" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "point_value" INTEGER NOT NULL DEFAULT 10,
    "part_number" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bonus_question_parts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "categories_name_idx" ON "categories"("name");

-- CreateIndex
CREATE INDEX "categories_parent_id_idx" ON "categories"("parent_id");

-- CreateIndex
CREATE INDEX "categories_topic_path_idx" ON "categories"("topic_path");

-- CreateIndex
CREATE INDEX "questions_category_id_idx" ON "questions"("category_id");

-- CreateIndex
CREATE INDEX "questions_question_type_idx" ON "questions"("question_type");

-- CreateIndex
CREATE INDEX "questions_school_level_idx" ON "questions"("school_level");

-- CreateIndex
CREATE INDEX "questions_difficulty_idx" ON "questions"("difficulty");

-- CreateIndex
CREATE INDEX "questions_category_id_question_type_idx" ON "questions"("category_id", "question_type");

-- CreateIndex
CREATE INDEX "questions_category_id_school_level_idx" ON "questions"("category_id", "school_level");

-- CreateIndex
CREATE INDEX "questions_category_id_difficulty_idx" ON "questions"("category_id", "difficulty");

-- AddForeignKey
ALTER TABLE "bonus_question_parts" ADD CONSTRAINT "bonus_question_parts_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
