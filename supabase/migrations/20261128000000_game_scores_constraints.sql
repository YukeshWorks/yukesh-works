-- Data validation for game_scores at the database layer. Row Level Security already limits
-- each user to their own rows; these checks stop a client (the publishable key is public)
-- from writing nonsense values into them.
--
-- NOT VALID: enforced for every new insert/update without failing on any existing row.
-- After checking existing data, run: ALTER TABLE public.game_scores VALIDATE CONSTRAINT <name>;

ALTER TABLE public.game_scores
  ADD CONSTRAINT game_scores_game_name_format
    CHECK (game_name ~ '^[a-z0-9-]{1,32}$') NOT VALID,
  ADD CONSTRAINT game_scores_non_negative
    CHECK (high_score >= 0 AND total_games_played >= 0 AND total_wins >= 0
           AND win_streak >= 0 AND best_win_streak >= 0
           AND (best_moves IS NULL OR best_moves >= 0)) NOT VALID,
  ADD CONSTRAINT game_scores_consistent_counts
    CHECK (total_wins <= total_games_played AND win_streak <= best_win_streak) NOT VALID;

-- user_id is the RLS key: never let an update move a row to another user.
DROP POLICY IF EXISTS "Users can update own scores" ON public.game_scores;
CREATE POLICY "Users can update own scores" ON public.game_scores
FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
