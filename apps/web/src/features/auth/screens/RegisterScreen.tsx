import { Link } from "react-router-dom";
import { Anchor, Box, Button, Checkbox, Grid, Stack, Text, Title } from "@ui";
import type { ApiResult, FieldErrors } from "@/lib/types";
import { FormField, FormStatus } from "@/shared/forms";
import { StandardCard } from "@/primitives";
import "@/primitives/baseline.css";

export function RegisterScreen(props: {
  errors: FieldErrors;
  result: ApiResult | null;
  loading: boolean;
  onInput: (e: React.FormEvent<HTMLElement>) => void;
  loginHref?: string;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const { errors, result, loading, onInput, onSubmit, loginHref = "/login" } = props;
  return (
    <Grid className="card-grid" gutter="lg">
      <Grid.Col span={{ base: 12, md: 6 }}>
        <StandardCard component="section">
          <Box component="header">
            <Title variant="page" className="baseline-textHeroTitle">
              Create account
            </Title>
            <Text variant="helper">Pick a username and join a league.</Text>
          </Box>
          <Box component="form" onSubmit={onSubmit} onInput={onInput} mt="md">
            <Stack gap="sm">
              <FormField label="Username" name="username" error={errors.username} />
              <FormField label="Email" name="email" error={errors.email} />
              <FormField
                label="Password"
                name="password"
                type="password"
                error={errors.password}
              />
              <Checkbox
                name="ageConfirmed"
                aria-required="true"
                label={
                  <>
                    I confirm I am 13 or older (see our{" "}
                    <Anchor component={Link} to="/terms" target="_blank">
                      Terms
                    </Anchor>
                    )
                  </>
                }
                error={errors.ageConfirmed}
              />
              <Button type="submit" loading={loading} variant="primary">
                {loading ? "Creating..." : "Create account"}
              </Button>
              <FormStatus loading={loading} result={result} />
            </Stack>
          </Box>
        </StandardCard>
      </Grid.Col>
      <Grid.Col span={{ base: 12, md: 6 }}>
        <StandardCard tone="nested" component="section">
          <Box component="header">
            <Title variant="card">Already have an account?</Title>
            <Text>Sign in to view leagues and drafts.</Text>
          </Box>
          <Button component={Link} to={loginHref} variant="outline">
            Go to login
          </Button>
        </StandardCard>
      </Grid.Col>
    </Grid>
  );
}
