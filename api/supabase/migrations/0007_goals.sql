-- Personal savings goals and contributions. Access remains user scoped by RLS.
CREATE TABLE public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  target_amount_pence BIGINT NOT NULL
    CHECK (target_amount_pence BETWEEN 1 AND 9007199254740991),
  target_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, user_id)
);

CREATE INDEX idx_goals_user_target_date ON public.goals(user_id, target_date);

CREATE TABLE public.goal_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id UUID NOT NULL,
  user_id UUID NOT NULL,
  amount_pence BIGINT NOT NULL CHECK (amount_pence BETWEEN 1 AND 9007199254740991),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT goal_contributions_goal_user_fk
    FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX idx_goal_contributions_goal_created
  ON public.goal_contributions(goal_id, created_at DESC);

ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_contributions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.goals TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.goal_contributions TO authenticated;

CREATE POLICY goals_select_own ON public.goals
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY goals_insert_own ON public.goals
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY goals_update_own ON public.goals
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY goals_delete_own ON public.goals
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY goal_contributions_select_own ON public.goal_contributions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY goal_contributions_insert_own ON public.goal_contributions
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = goal_contributions.goal_id
        AND g.user_id = auth.uid()
    )
  );

CREATE POLICY goal_contributions_delete_own ON public.goal_contributions
  FOR DELETE USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.goals g
      WHERE g.id = goal_contributions.goal_id
        AND g.user_id = auth.uid()
    )
  );
