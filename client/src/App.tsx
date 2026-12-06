import { Admin, Resource, type DataProvider } from "react-admin";
import restProvider from "ra-data-simple-rest";
import { i18nProvider } from "./i18nProvider";
import { ViceCityLayout } from "./layout/ViceCityLayout";
import { viceCityDarkTheme, viceCityLightTheme } from "./theme/viceCity";
import PostList from "./components/PostList";
import PostCreate from "./components/PostCreate";
import PostEdit from "./components/PostEdit";
import UserList from "./components/UserList";
import UserCreate from "./components/UserCreate";
import UserEdit from "./components/UserEdit";

const defaultDataProvider = restProvider("/api");

interface AppProps {
  dataProvider?: DataProvider;
}

function App({ dataProvider = defaultDataProvider }: AppProps) {
  return (
    <Admin
      title="Vice City Admin"
      dataProvider={dataProvider}
      i18nProvider={i18nProvider}
      layout={ViceCityLayout}
      theme={viceCityLightTheme}
      darkTheme={viceCityDarkTheme}
      defaultTheme="dark"
    >
      <Resource
        name="posts"
        list={PostList}
        create={PostCreate}
        edit={PostEdit}
      />
      <Resource
        name="users"
        list={UserList}
        create={UserCreate}
        edit={UserEdit}
      />
    </Admin>
  );
}

export default App;
