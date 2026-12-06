import {
  List,
  Datagrid,
  SimpleList,
  TextField,
  EditButton,
  DeleteButton,
  EmailField,
} from "react-admin";
import { useMediaQuery, type Theme } from "@mui/material";
import type { User } from "../types";

const UserList = () => {
  const isSmall = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));
  return (
    <List<User>>
      {isSmall ? (
        <SimpleList<User>
          primaryText={(user) => user.name}
          secondaryText={(user) => user.email}
          rowClick="edit"
        />
      ) : (
        <Datagrid>
          <TextField<User> source="id" />
          <TextField<User> source="name" />
          <EmailField<User> source="email" />
          <EditButton />
          <DeleteButton />
        </Datagrid>
      )}
    </List>
  );
};

export default UserList;
