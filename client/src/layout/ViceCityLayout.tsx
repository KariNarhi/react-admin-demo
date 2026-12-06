import { AppBar, Layout, TitlePortal, type LayoutProps } from "react-admin";
import { Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { viceCityTokens } from "../theme/viceCity";

const ViceCityAppBar = () => {
  const { t } = useTranslation();
  return (
    <AppBar
      color="primary"
      sx={{ backgroundColor: viceCityTokens.deepViolet, color: "#ffffff" }}
    >
      {/* A span, not a heading: the page title keeps the heading semantics. */}
      <Typography
        component="span"
        variant="h5"
        sx={{
          background: `linear-gradient(90deg, ${viceCityTokens.coralPink}, ${viceCityTokens.orange}, ${viceCityTokens.warmYellow})`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          whiteSpace: "nowrap",
          mr: 2,
        }}
      >
        {t("appTitle", "Vice City Admin")}
      </Typography>
      {/* The page title is hidden on phones, where only the brand fits. */}
      <TitlePortal sx={{ display: { xs: "none", sm: "block" } }} />
      <span style={{ flex: 1 }} />
    </AppBar>
  );
};

export const ViceCityLayout = (props: LayoutProps) => (
  <Layout {...props} appBar={ViceCityAppBar} />
);
